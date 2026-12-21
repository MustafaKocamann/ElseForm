import ctypes
import errno
import hashlib
import io
import os
import re
import secrets
import stat
import sys
import threading
from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import BinaryIO

from PIL import Image, ImageOps
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import photo_dir
from app.database import open_engine
from app.models import Card, Trial


class InvalidImage(Exception):
    pass


class TooLarge(Exception):
    pass


class Busy(Exception):
    pass


class MissingPhoto(Exception):
    pass


class StorageError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class Prepared:
    data: bytes = field(repr=False)
    digest: bytes = field(repr=False)


_MAX_BYTES = 5_000_000
_capacity = threading.BoundedSemaphore(2)


def _encode(raw: bytes) -> bytes:
    with Image.open(io.BytesIO(raw), formats=("JPEG", "PNG", "WEBP")) as image:
        width, height = image.size
        longest = max(width, height)
        if (
            image.format not in ("JPEG", "PNG", "WEBP")
            or longest > 10_000
            or width * height > 25_000_000
            or getattr(image, "n_frames", 1) != 1
            or getattr(image, "is_animated", False)
        ):
            raise InvalidImage
        if image.format == "PNG":
            # Verify chunk checksums too. load() alone accepts some truncated PNGs.
            with Image.open(io.BytesIO(raw), formats=("PNG",)) as png:
                png.verify()
        image.load()
        ImageOps.exif_transpose(image, in_place=True)
        mode = "RGBA" if image.has_transparency_data else "RGB"
        pixels = image if image.mode == mode else image.convert(mode)
        pixels.info.clear()
        if longest > 1600:
            width, height = pixels.size
            pixels = pixels.resize(
                (
                    max(1, round(width * 1600 / longest)),
                    max(1, round(height * 1600 / longest)),
                ),
                Image.Resampling.LANCZOS,
            )
        output = io.BytesIO()
        pixels.save(output, "WEBP", quality=85)
        return output.getvalue()


def prepare(stream: BinaryIO) -> Prepared:
    if not _capacity.acquire(blocking=False):
        raise Busy
    try:
        buf = io.BytesIO()
        while chunk := stream.read(min(65536, _MAX_BYTES + 1 - buf.tell())):
            if buf.tell() + len(chunk) > _MAX_BYTES:
                raise TooLarge
            buf.write(chunk)
        raw = buf.getvalue()
        digest = hashlib.sha256(raw).digest()
        try:
            return Prepared(_encode(raw), digest)
        except (
            OSError,
            ValueError,
            SyntaxError,
            OverflowError,
            Image.DecompressionBombError,
        ):
            raise InvalidImage from None
    except OSError:
        raise StorageError from None
    finally:
        _capacity.release()


_FINAL = re.compile(r"[0-9a-f]{32}\.webp")
_TEMP = re.compile(r"\.tmp-[0-9a-f]{32}")


@contextmanager
def _directory(managed: bool = True) -> Generator[int]:
    if sys.platform != "linux":
        raise StorageError
    root = Path(photo_dir())
    if not root.is_absolute() or ".." in root.parts:
        raise StorageError
    flags = os.O_DIRECTORY | os.O_NOFOLLOW
    fd = os.open("/", flags)
    try:
        for part in (*root.parts[1:], *(("v1",) if managed else ())):
            parent = fd
            fd = os.open(part, flags, dir_fd=parent)
            os.close(parent)
        yield fd
    finally:
        os.close(fd)


def _read_file(name: str, managed: bool) -> BinaryIO:
    if sys.platform == "win32":
        # Local read-only fixtures. Pin each component without following reparse points.
        import _winapi
        import msvcrt
        from contextlib import ExitStack

        root = Path(photo_dir())
        if not root.is_absolute() or ".." in root.parts or ":" in name:
            raise MissingPhoto
        path = root / "v1" / name if managed else root / name
        with ExitStack() as stack:
            for parent in reversed(path.parents):
                if parent == Path(path.anchor):
                    continue
                handle = _winapi.CreateFile(str(parent), 0, 3, 0, 3, 0x02200000, 0)
                stack.callback(_winapi.CloseHandle, handle)
                if parent.is_symlink() or parent.is_junction():
                    raise MissingPhoto
            handle = _winapi.CreateFile(str(path), 0x80000000, 1, 0, 3, 0x00200000, 0)
            try:
                if path.is_symlink() or path.is_junction():
                    raise MissingPhoto
                descriptor = msvcrt.open_osfhandle(handle, os.O_RDONLY | os.O_BINARY)
            except BaseException:
                _winapi.CloseHandle(handle)
                raise
            return os.fdopen(descriptor, "rb")
    with _directory(managed) as fd:
        return os.fdopen(
            os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd), "rb"
        )


def _validate_webp(data: bytes) -> None:
    try:
        with Image.open(io.BytesIO(data), formats=("WEBP",)) as image:
            if getattr(image, "n_frames", 1) != 1:
                raise MissingPhoto
            image.load()
    except (ValueError, OSError, SyntaxError, Image.DecompressionBombError):
        raise MissingPhoto from None


def open_photo(key: str) -> BinaryIO:
    managed = key.startswith("v1/")
    name = key.removeprefix("v1/")
    if (
        not name.endswith(".webp")
        or "/" in name
        or "\\" in name
        or "\0" in name
        or (managed and not _FINAL.fullmatch(name))
    ):
        raise MissingPhoto
    try:
        file = _read_file(name, managed)
        try:
            if not stat.S_ISREG(os.fstat(file.fileno()).st_mode):
                raise MissingPhoto
            _validate_webp(file.read())
            file.seek(0)
            return file
        except BaseException:
            file.close()
            raise
    except OSError as exc:
        if exc.errno in (
            errno.ENOENT,
            errno.ENOTDIR,
            errno.ELOOP,
            errno.EISDIR,
            errno.ENAMETOOLONG,
            errno.ENXIO,
        ):
            raise MissingPhoto from None
        raise StorageError from None


# One transaction-level advisory key shared by all writers and the sweep.
_LOCK = 0x454C5345464F524D


class _Guard:
    def __init__(self, db: Session, *, maintenance: bool = False):
        self.db = db
        self.connection = db.connection()
        self.transaction = self.connection.get_transaction()
        self._check_transaction()
        if self.connection.get_isolation_level() != "READ COMMITTED":
            raise StorageError
        lock = text(
            "SELECT pg_advisory_xact_lock(:id)"
            if maintenance
            else "SELECT pg_advisory_xact_lock_shared(:id)"
        )
        self.xid = self.connection.scalar(text("SELECT pg_current_xact_id()"))
        self.connection.execute(lock, {"id": _LOCK})
        self.check(db)

    def _check_transaction(self):
        if (
            self.db.in_nested_transaction()
            or self.connection.in_nested_transaction()
            or self.transaction is None
            or self.connection.get_transaction() is not self.transaction
        ):
            raise StorageError

    def check(self, db: Session):
        self._check_transaction()
        if (
            db is not self.db
            or db.connection() is not self.connection
            or self.connection.scalar(text("SELECT pg_current_xact_id()")) != self.xid
        ):
            raise StorageError

    @contextmanager
    def change(self, fd: int):
        if sys.platform != "linux":
            raise StorageError
        import fcntl

        fcntl.flock(fd, fcntl.LOCK_EX)
        try:
            self.check(self.db)
            yield
        finally:
            fcntl.flock(fd, fcntl.LOCK_UN)

    def references(self, key: str | None = None) -> set[str]:
        self.check(self.db)
        result = set()
        for column in (Card.photo_key, Trial.photo_key):
            condition = column == key if key else column.is_not(None)
            result.update(self.connection.scalars(select(column).where(condition)))
        return {key for key in result if key is not None}


def _remove(fd: int, name: str, expected: os.stat_result, guard: _Guard) -> bool:
    with guard.change(fd):
        try:
            current = os.stat(name, dir_fd=fd, follow_symlinks=False)
            if not stat.S_ISREG(current.st_mode) or not os.path.samestat(
                current, expected
            ):
                return False
            os.unlink(name, dir_fd=fd)
            return True
        except FileNotFoundError:
            return False


def _publish(fd: int, temp: str, name: str):
    try:
        rename = ctypes.CDLL(None, use_errno=True).renameat2
    except AttributeError:
        raise StorageError from None
    # Linux RENAME_NOREPLACE. Never fall back to overwriting rename().
    if rename(fd, temp.encode(), fd, name.encode(), 1) != 0:
        raise StorageError


@dataclass(frozen=True, slots=True, repr=False)
class Created:
    _name: str
    _file: BinaryIO
    _guard: _Guard

    def key_for(self, db: Session) -> str:
        if self._file.closed:
            raise StorageError
        self._guard.check(db)
        return "v1/" + self._name

    def close(self):
        self._file.close()


def _store(db: Session, prepared: Prepared) -> Created:
    if sys.platform != "linux":
        raise StorageError
    guard = _Guard(db)
    temp = ".tmp-" + secrets.token_hex(16)
    name = secrets.token_hex(16) + ".webp"
    with _directory() as fd:
        with guard.change(fd):
            file = os.fdopen(
                os.open(
                    temp,
                    os.O_RDWR | os.O_EXCL | os.O_CREAT | os.O_NOFOLLOW,
                    0o600,
                    dir_fd=fd,
                ),
                "w+b",
            )
        try:
            file.write(prepared.data)
            file.flush()
            os.fsync(file.fileno())
            file.seek(0)
            _validate_webp(file.read())
            with guard.change(fd):
                if not os.path.samestat(
                    os.fstat(file.fileno()),
                    os.stat(temp, dir_fd=fd, follow_symlinks=False),
                ):
                    raise StorageError
                if guard.references("v1/" + name):
                    raise StorageError
                _publish(fd, temp, name)
                os.fsync(fd)
            return Created(name, file, guard)
        except BaseException:
            try:
                _remove(fd, temp, os.fstat(file.fileno()), guard)
            finally:
                file.close()
            raise


def store(db: Session, prepared: Prepared) -> Created:
    try:
        return _store(db, prepared)
    except (OSError, SQLAlchemyError, MissingPhoto):
        raise StorageError from None


def discard_unbound(db: Session, created: Created) -> bool:
    """Only after a definite rollback or a successful, unused write."""
    if not isinstance(created, Created) or created._file.closed:
        raise StorageError
    try:
        guard = _Guard(db)
        if guard.xid == created._guard.xid or (
            created._guard.transaction and created._guard.transaction.is_active
        ):
            raise StorageError
        # A disconnected writer may still have a live transaction on the server.
        status = guard.connection.scalar(
            text("SELECT pg_xact_status(CAST(:xid AS xid8))"),
            {"xid": str(created._guard.xid)},
        )
        if status not in ("committed", "aborted"):
            raise StorageError
        if guard.references("v1/" + created._name):
            return False
        with _directory() as fd:
            return _remove(fd, created._name, os.fstat(created._file.fileno()), guard)
    except (OSError, SQLAlchemyError):
        raise StorageError from None
    finally:
        created.close()


def _candidates(fd: int) -> dict[str, os.stat_result]:
    files = {}
    for name in os.listdir(fd):
        if _TEMP.fullmatch(name) or _FINAL.fullmatch(name):
            entry = os.stat(name, dir_fd=fd, follow_symlinks=False)
            if stat.S_ISREG(entry.st_mode):
                files[name] = entry
    return files


def cleanup(db: Session) -> tuple[int, int]:
    guard = _Guard(db, maintenance=True)
    removed = failed = 0
    with _directory() as fd:
        candidates = _candidates(fd)
        protected = guard.references()
        for name, entry in candidates.items():
            if "v1/" + name not in protected:
                try:
                    removed += _remove(fd, name, entry, guard)
                except OSError:
                    failed += 1
    return removed, failed


if __name__ == "__main__":
    if sys.argv[1:] != ["cleanup"]:
        raise SystemExit(2)
    try:
        with Session(open_engine()) as session, session.begin():
            removed, failed = cleanup(session)
    except (StorageError, SQLAlchemyError, OSError):
        raise SystemExit(1) from None
    print(f"removed={removed} failed={failed}")
    raise SystemExit(int(bool(failed)))
