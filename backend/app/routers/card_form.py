import asyncio
import io
import logging
import re
from collections.abc import Callable, Collection
from threading import BoundedSemaphore

from anyio import CancelScope
from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ValidationError
from python_multipart import MultipartParser
from python_multipart.exceptions import MultipartParseError
from starlette.concurrency import run_in_threadpool

from app.schemas import CardInput, ResubmissionInput, TrialPhotoInput
from app.services import images

MAX_BODY = 5_100_000
_uploads = BoundedSemaphore(2)
PARAM = re.compile(
    r';[ \t]*([\w-]+)[ \t]*=[ \t]*(?:"([^"\r\n]*)"|([^; \t"\r\n]+))[ \t]*', re.ASCII
)


def invalid(field="request", kind="invalid"):
    return RequestValidationError([{"loc": ("body", field), "type": kind}])


async def read_body(request: Request) -> bytes:
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY:
            raise HTTPException(413)
        body.extend(chunk)
    return bytes(body)


async def upload[T](request: Request, submit: Callable[[list[str], bytes], T]) -> T:
    if not _uploads.acquire(blocking=False):
        raise HTTPException(503, "unavailable", headers={"Retry-After": "1"})
    try:
        body = await read_body(request)
        worker = asyncio.create_task(
            run_in_threadpool(submit, request.headers.getlist("content-type"), body)
        )
        try:
            return await asyncio.shield(worker)
        except asyncio.CancelledError:
            # The thread still owns the request buffer and database session.
            with CancelScope(shield=True):
                finished = asyncio.gather(worker, return_exceptions=True)
                while not finished.done():
                    try:
                        await asyncio.shield(finished)
                    except asyncio.CancelledError:
                        continue
            raise
    finally:
        _uploads.release()


def parameters(header: str, expected: str | None = None) -> dict[str, str]:
    value = header.split(";", 1)[0]
    if expected is not None and value.strip().lower() != expected:
        raise ValueError
    pos = len(value)
    params = {}
    while pos < len(header):
        match = PARAM.match(header, pos)
        if not match or match[1].lower() in params:
            raise ValueError
        params[match[1].lower()] = match[2] if match[2] is not None else match[3]
        pos = match.end()
    return params


def parse(
    content_types: list[str], body: bytes, allowed: Collection[str]
) -> tuple[dict[str, str], bytes | None]:
    (content_type,) = content_types
    params = parameters(content_type, "multipart/form-data")
    boundary = params["boundary"]
    if (
        len(params) != 1
        or not re.fullmatch(r"[a-zA-Z0-9'()+_,./:=? -]{1,70}", boundary)
        or boundary.endswith(" ")
    ):
        raise ValueError
    delimiter = b"--" + boundary.encode()
    closing = b"\r\n" + delimiter + b"--"
    if (
        not body.startswith(delimiter + b"\r\n")
        or not body.endswith((closing, closing + b"\r\n"))
        or body.count(closing) != 1
    ):
        raise ValueError

    headers: dict[bytes, bytes] = {}
    fields: dict[str, str] = {}
    photo = None
    key = bytearray()
    value = bytearray()
    data = bytearray()
    complete = False

    def header():
        name = bytes(key).lower()
        if name in headers or name not in (b"content-disposition", b"content-type"):
            raise ValueError
        headers[name] = bytes(value).strip()
        key.clear()
        value.clear()

    def part():
        nonlocal photo
        if b"content-type" in headers:
            media = headers[b"content-type"].decode("latin1")
            if media.lower().startswith("multipart"):
                raise ValueError
            parameters(media)
        options = parameters(
            headers[b"content-disposition"].decode("latin1"), "form-data"
        )
        name = options.pop("name")
        if name == "photo":
            if photo is not None or not options.pop("filename").strip():
                raise ValueError
            photo = bytes(data)
        else:
            if name not in allowed or name in fields:
                raise ValueError
            # Browsers send line breaks as CRLF. Count each one once, as in JSON.
            fields[name] = data.decode("utf8").replace("\r\n", "\n")
        if options:
            raise ValueError
        data.clear()
        headers.clear()

    def finish():
        nonlocal complete
        complete = True

    parser = MultipartParser(
        boundary,
        {
            "on_header_field": lambda b, i, j: key.extend(b[i:j]),
            "on_header_value": lambda b, i, j: value.extend(b[i:j]),
            "on_header_end": header,
            "on_part_data": lambda b, i, j: data.extend(b[i:j]),
            "on_part_end": part,
            "on_end": finish,
        },
    )
    parser.logger = logging.getLogger("app.card_upload.parser")
    parser.logger.disabled = True
    parser.write(body)
    parser.finalize()
    if not complete:
        raise ValueError
    return fields, photo


def prepare_form(
    content_types: list[str], body: bytes
) -> tuple[CardInput, images.Prepared]:
    return _prepare(CardInput, content_types, body)


def prepare_trial_form(
    content_types: list[str], body: bytes
) -> tuple[TrialPhotoInput, images.Prepared]:
    return _prepare(TrialPhotoInput, content_types, body)


def prepare_resubmission(
    content_types: list[str], body: bytes
) -> tuple[ResubmissionInput, images.Prepared | None]:
    fields, photo = _read(ResubmissionInput, content_types, body)
    form = _validate(ResubmissionInput, fields)
    return form, _decode(photo) if photo is not None else None


def _prepare[T: (CardInput, TrialPhotoInput)](
    model: type[T], content_types: list[str], body: bytes
) -> tuple[T, images.Prepared]:
    fields, photo = _read(model, content_types, body)
    if photo is None:
        raise invalid("photo", "missing")
    return _validate(model, fields), _decode(photo)


def _read(
    model: type[BaseModel], content_types: list[str], body: bytes
) -> tuple[dict[str, str], bytes | None]:
    try:
        return parse(content_types, body, model.model_fields.keys())
    except (ValueError, KeyError, MultipartParseError):
        raise invalid() from None


def _validate[T: BaseModel](model: type[T], fields: dict[str, str]) -> T:
    for key, value in list(fields.items()):
        if "\x00" in value:
            raise invalid(key)
        if key in ("materials", "minutes", "photo_alt") and not value.strip():
            del fields[key]
    if "photo_equivalent" in fields and fields["photo_equivalent"] not in (
        "true",
        "false",
    ):
        raise invalid("photo_equivalent")
    if fields.get("photo_equivalent") == "false" and "photo_alt" not in fields:
        raise invalid("photo_alt", "missing")
    for key in ("minutes", "submission"):
        if key in fields:
            digits = fields[key].strip()
            if not re.fullmatch("[0-9]+", digits):
                raise invalid(key)
            fields[key] = digits.lstrip("0") or "0"
    try:
        return model.model_validate(fields)
    except ValidationError as exc:
        raise RequestValidationError(
            [
                {"loc": ("body", *e["loc"]), "type": e["type"]}
                for e in exc.errors(include_input=False)
            ]
        ) from None


def _decode(photo: bytes) -> images.Prepared:
    try:
        return images.prepare(io.BytesIO(photo))
    except images.InvalidImage:
        raise invalid("photo") from None
    except images.TooLarge:
        raise HTTPException(413) from None
    except images.Busy:
        raise HTTPException(503, "unavailable", headers={"Retry-After": "1"}) from None
    except images.StorageError:
        raise HTTPException(503, "unavailable") from None
