"""Linux storage tests run on stdin inside the isolated API container."""

import errno
import io
import os
import subprocess
import sys
import threading
import time
import unittest
from concurrent.futures import Future, ThreadPoolExecutor
from contextlib import ExitStack, closing
from datetime import UTC, datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException
from PIL import Image
from sqlalchemy import event, select, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import open_engine
from app.models import Card, Trial, User
from app.schemas import TrialInput, TrialPhotoInput
from app.services import images as im
from app.services.trials import submit as submit_trial

if os.getenv("ELSEFORM_PHOTO_TEST") != "1" or os.getenv("POSTGRES_HOST") != "db":
    raise SystemExit("Requires isolated Compose test database")

engine = open_engine()


def prepare(color="blue", size=(48, 30)):
    stream = io.BytesIO()
    Image.new("RGB", size, color).save(stream, "PNG")
    stream.seek(0)
    return im.prepare(stream)


class Storage(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory(dir="/app/photos")))
        self.enterContext(patch.dict(os.environ, CARD_PHOTO_DIR=str(self.root)))
        self.dir = self.root / "v1"
        self.dir.mkdir()
        self.db = self.enterContext(Session(engine, expire_on_commit=False))
        author = User(name="Test")
        self.db.add(author)
        self.db.commit()
        self.author = author.id
        self.photo = prepare()

    def card(self, key, request=None):
        return Card(
            author_id=self.author,
            request_id=request or uuid4(),
            category="food",
            steps="s",
            title="t",
            difference="d",
            photo_key=key,
        )

    def sweep(self):
        with Session(engine) as db, db.begin():
            return im.cleanup(db)

    def submission(self):
        from app.schemas import CardInput

        return CardInput(
            request_id=uuid4(),
            category="food",
            title="a",
            difference="b",
            steps="c",
            photo_equivalent=True,
        )

    def test_creation_races(self):
        from app.services.cards import create_card

        for conflict in (False, True):
            form = self.submission()
            barrier = threading.Barrier(2, timeout=10)
            store = im.store

            def concurrent_store(db, photo, barrier=barrier, store=store):
                barrier.wait()
                return store(db, photo)

            def submit(title, form=form):
                with Session(engine) as db:
                    try:
                        _, status = create_card(
                            db,
                            self.author,
                            form.model_copy(update={"title": title}),
                            self.photo,
                            lambda: self.author,
                        )
                        return status
                    except HTTPException as exc:
                        return exc.status_code

            with (
                patch.object(im, "store", concurrent_store),
                ThreadPoolExecutor(2) as pool,
            ):
                self.assertCountEqual(
                    pool.map(submit, ["a", "z" if conflict else "a"]),
                    [201, 409 if conflict else 200],
                )
            row = self.db.scalars(
                select(Card).where(Card.request_id == form.request_id)
            ).one()
            self.assertEqual(row.photo_sha256, self.photo.digest)
            with im.open_photo(row.photo_key) as photo:
                self.assertEqual(photo.read(), self.photo.data)
            self.assertEqual(len(list(self.dir.iterdir())), 2 if conflict else 1)

    def test_creation_failure_outcomes(self):
        from app.services.cards import create_card

        for failure in (
            "insert",
            "before_commit",
            "after_commit",
            "rollback",
            "discard",
        ):
            form = self.submission()
            with Session(engine) as db:
                commit = db.commit

                def fail(failure=failure, commit=commit):
                    if failure == "after_commit":
                        commit()
                    raise SQLAlchemyError()

                with (
                    patch.object(db, "commit", fail),
                    self.assertRaises(HTTPException) as error,
                    ExitStack() as stack,
                ):
                    if failure in ("insert", "rollback", "discard"):
                        stack.enter_context(
                            patch.object(
                                db, "scalar", side_effect=[None, SQLAlchemyError()]
                            )
                        )
                    if failure == "rollback":
                        stack.enter_context(
                            patch.object(db, "rollback", side_effect=SQLAlchemyError())
                        )
                    if failure == "discard":
                        stack.enter_context(
                            patch.object(im, "discard_unbound", return_value=False)
                        )
                    create_card(db, self.author, form, self.photo, lambda: self.author)
                self.assertEqual(error.exception.status_code, 503)
            with Session(engine) as db:
                view, status = create_card(
                    db, self.author, form, self.photo, lambda: self.author
                )
                self.assertEqual(status, 200 if failure == "after_commit" else 201)
            self.assertEqual(
                self.sweep(),
                (int(failure in ("before_commit", "rollback", "discard")), 0),
            )
            with im.open_photo(self.db.get_one(Card, view.id).photo_key) as photo:
                self.assertEqual(photo.read(), self.photo.data)

    def rejected_card(self):
        with closing(im.store(self.db, self.photo)) as created:
            card = self.card(created.key_for(self.db))
            card.status = "rejected"
            card.photo_sha256 = self.photo.digest
            card.photo_equivalent = True
            self.db.add(card)
            self.db.commit()
        return card

    def resubmit(self, db, card_id, photo, title="new"):
        from app.schemas import ResubmissionInput
        from app.services.cards import resubmit_card

        db.execute(text("SET LOCAL statement_timeout='15s'"))
        form = ResubmissionInput(
            submission=1,
            category="food",
            title=title,
            difference="b",
            steps="c",
            photo_equivalent=False,
            photo_alt="new photo",
        )
        return resubmit_card(db, self.author, card_id, form, photo, lambda: self.author)

    def assert_resubmitted(self, card, old, photo):
        self.db.refresh(card)
        self.assertEqual((card.status, card.submission), ("pending", 2))
        self.assertTrue(card.resubmit_photo)
        self.assertEqual(card.photo_sha256, photo.digest)
        self.assertNotEqual(card.photo_key, old)
        with im.open_photo(card.photo_key) as opened:
            self.assertEqual(opened.read(), photo.data)

    def test_resubmission_replaces_the_photo(self):
        card, red = self.rejected_card(), prepare("red")
        old = card.photo_key
        with Session(engine) as db:
            view = self.resubmit(db, card.id, red)
        self.assertEqual((view.status, view.submission), ("pending", 2))
        self.assert_resubmitted(card, old, red)
        with Session(engine) as db:
            self.assertEqual(self.resubmit(db, card.id, red), view)
        for photo in (self.photo, None):
            with Session(engine) as db, self.assertRaises(HTTPException) as error:
                self.resubmit(db, card.id, photo)
            self.assertEqual(error.exception.status_code, 409)
        # The replaced file stays until maintenance removes it.
        self.assertTrue((self.root / old).exists())
        self.assertEqual(self.sweep(), (1, 0))
        self.assertFalse((self.root / old).exists())
        self.assert_resubmitted(card, old, red)
        self.assertEqual(self.sweep(), (0, 0))

    def test_resubmission_races(self):
        for conflict in (False, True):
            card, red = self.rejected_card(), prepare("red")
            old = card.photo_key
            ready = threading.Barrier(2, timeout=10)

            def submit(photo, ready=ready, card_id=card.id):
                with Session(engine) as db:
                    ready.wait()
                    try:
                        return self.resubmit(db, card_id, photo).submission
                    except HTTPException as exc:
                        return exc.status_code

            other = prepare("green") if conflict else red
            with ThreadPoolExecutor(2) as pool:
                results = list(pool.map(submit, (red, other)))
            self.assertCountEqual(results, [2, 409 if conflict else 2])
            winner = other if results[0] == 409 else red
            self.assert_resubmitted(card, old, winner)
            # The waiting request never writes a file, so only the old one is left.
            self.assertEqual(self.sweep(), (1, 0))

    def test_resubmission_failure_outcomes(self):
        for failure in ("store", "write", "discard", "before_commit", "after_commit"):
            card, red = self.rejected_card(), prepare("red")
            old = card.photo_key
            with Session(engine) as db, ExitStack() as faults:
                if failure == "store":
                    faults.enter_context(
                        patch.object(im, "_publish", side_effect=OSError)
                    )
                elif failure in ("write", "discard"):

                    @event.listens_for(db.connection(), "before_cursor_execute")
                    def fail(conn, cursor, statement, params, context, many):
                        if context.isupdate:
                            raise SQLAlchemyError()

                else:
                    commit = db.commit

                    def uncertain(failure=failure, commit=commit):
                        if failure == "after_commit":
                            commit()
                        raise SQLAlchemyError()

                    faults.enter_context(patch.object(db, "commit", uncertain))
                if failure == "discard":
                    faults.enter_context(
                        patch.object(im, "discard_unbound", return_value=False)
                    )
                with self.assertRaises(HTTPException) as error:
                    self.resubmit(db, card.id, red)
                self.assertEqual(error.exception.status_code, 503)
            self.db.refresh(card)
            if failure == "after_commit":
                self.assert_resubmitted(card, old, red)
            else:
                self.assertEqual((card.status, card.submission), ("rejected", 1))
                self.assertEqual((card.photo_key, card.title), (old, "t"))
                self.assertTrue((self.root / old).exists())
            with Session(engine) as db:
                self.resubmit(db, card.id, red)
            self.assert_resubmitted(card, old, red)
            orphans = int(failure in ("discard", "before_commit"))
            self.assertEqual(self.sweep(), (1 + orphans, 0))

    def published_card(self):
        card = self.card("legacy.webp")
        card.status = "published"
        card.published_at = datetime.now(UTC)
        self.db.add(card)
        self.db.commit()
        return card.id

    def attempt(self, db, card_id, request_id, photo, before_insert=None):
        db.execute(text("SET LOCAL statement_timeout='15s'"))
        if before_insert:
            # Both writers must have passed the replay check and any file write.
            @event.listens_for(db.connection(), "before_cursor_execute")
            def intercept(conn, cursor, statement, params, context, many):
                if (
                    context.isinsert
                    and context.compiled.statement.table.name == "trials"
                ):
                    before_insert()

        fields = {"request_id": request_id, "outcome": "mixed", "note": "Result"}
        body = (
            TrialPhotoInput(**fields, photo_equivalent=True)
            if photo
            else TrialInput(**fields)
        )
        return submit_trial(db, self.author, card_id, body, photo, lambda: self.author)

    def trial_rows(self, orphans=0):
        rows = self.db.scalars(select(Trial).where(Trial.user_id == self.author)).all()
        files = set(self.dir.iterdir())
        bound = [self.root / row.photo_key for row in rows if row.photo_key]
        self.assertEqual(len(files), len(bound) + orphans)
        self.assertTrue(files.issuperset(bound))
        return rows

    def test_trial_races(self):
        first, second = self.published_card(), self.published_card()

        def race(card_id, request_id, photo, ready):
            with Session(engine) as db:
                try:
                    view = self.attempt(db, card_id, request_id, photo, ready.wait)
                    return 200, view.id
                except HTTPException as exc:
                    return exc.status_code, None

        for target, other in (
            (first, self.photo),
            (first, prepare("red")),
            (first, None),
            (second, self.photo),
        ):
            request_id = uuid4()
            ready = threading.Barrier(2, timeout=10)
            with ThreadPoolExecutor(2) as pool:
                a = pool.submit(race, first, request_id, self.photo, ready)
                b = pool.submit(race, target, request_id, other, ready)
                results = [a.result(20), b.result(20)]
            (row,) = [r for r in self.trial_rows() if r.request_id == request_id]
            for result, card_id, photo in zip(
                results, (first, target), (self.photo, other), strict=True
            ):
                if row.card_id == card_id and row.photo_sha256 == (
                    photo.digest if photo else None
                ):
                    self.assertEqual(result, (200, row.id))
                    if photo:
                        self.assertEqual(
                            (self.root / row.photo_key).read_bytes(), photo.data
                        )
                    else:
                        self.assertIsNone(row.photo_key)
                else:
                    self.assertEqual(result, (409, None))
            self.assertIn((200, row.id), results)
            self.assertEqual(self.sweep(), (0, 0))
            self.trial_rows()

    def test_trial_blocks_unpublication(self):
        card_id = self.published_card()
        started = Future()

        def archive():
            with engine.begin() as conn:
                conn.execute(text("SET LOCAL statement_timeout='15s'"))
                started.set_result(conn.scalar(text("SELECT pg_backend_pid()")))
                conn.execute(
                    text("UPDATE cards SET status='archived' WHERE id=:id"),
                    {"id": card_id},
                )

        with ThreadPoolExecutor(1) as pool:
            writer = self.db.scalar(text("SELECT pg_backend_pid()"))
            jobs = []

            def check_lock():
                jobs.append(pool.submit(archive))
                pid = started.result(5)
                deadline = time.monotonic() + 8
                with engine.connect() as observer:
                    while time.monotonic() < deadline:
                        if writer in observer.scalar(
                            text("SELECT pg_blocking_pids(:pid)"), {"pid": pid}
                        ):
                            return
                        time.sleep(0.03)
                self.fail("publication update did not wait for trial insertion")

            self.attempt(self.db, card_id, uuid4(), self.photo, check_lock)
            (update,) = jobs
            update.result(10)
        self.assertEqual(
            self.db.get_one(Card, card_id, populate_existing=True).status, "archived"
        )
        self.assertEqual(len(self.trial_rows()), 1)

    def test_trial_failure_outcomes(self):
        card_id = self.published_card()
        with im._capacity, im._capacity, self.assertRaises(im.Busy):
            prepare()
        self.assertEqual(self.trial_rows(), [])
        for failure in (
            "store",
            "insert",
            "rollback",
            "discard",
            "discard_error",
            "before_commit",
            "after_commit",
        ):
            request_id = uuid4()
            count = len(self.trial_rows())

            def fail():
                raise SQLAlchemyError()

            with Session(engine) as db, ExitStack() as faults:
                before_insert = None
                if failure == "store":
                    faults.enter_context(
                        patch.object(im, "_publish", side_effect=OSError)
                    )
                elif failure in ("before_commit", "after_commit"):
                    commit = db.commit

                    def uncertain(failure=failure, commit=commit):
                        if failure == "after_commit":
                            commit()
                        fail()

                    faults.enter_context(patch.object(db, "commit", uncertain))
                else:
                    before_insert = fail
                if failure == "rollback":
                    faults.enter_context(
                        patch.object(db, "rollback", side_effect=SQLAlchemyError)
                    )
                discard = faults.enter_context(
                    patch.object(im, "discard_unbound", wraps=im.discard_unbound)
                )
                if failure == "discard":
                    discard.return_value = False
                elif failure == "discard_error":
                    discard.side_effect = im.StorageError
                with self.assertRaises(HTTPException) as error:
                    self.attempt(db, card_id, request_id, self.photo, before_insert)
                self.assertEqual(error.exception.status_code, 503)
                self.assertEqual(
                    discard.call_count,
                    int(failure in ("insert", "discard", "discard_error")),
                )

            orphans = int(
                failure in ("before_commit", "rollback", "discard", "discard_error")
            )
            rows = self.trial_rows(orphans)
            self.assertEqual(len(rows), count + int(failure == "after_commit"))
            with Session(engine) as retry:
                view = self.attempt(retry, card_id, request_id, self.photo)
            if failure == "after_commit":
                self.assertIn(view.id, [r.id for r in rows])
            self.assertEqual(len(self.trial_rows(orphans)), count + 1)
            self.assertEqual(self.sweep(), (orphans, 0))
            self.assertEqual(len(self.trial_rows()), count + 1)
            row = self.db.get_one(Trial, view.id)
            self.assertEqual(row.photo_sha256, self.photo.digest)
            assert row.photo_key is not None
            self.assertEqual((self.root / row.photo_key).read_bytes(), self.photo.data)

    def test_rollback(self):
        with closing(im.store(self.db, self.photo)) as created:
            path = self.root / created.key_for(self.db)
            self.assertEqual(path.read_bytes(), self.photo.data)
            self.db.rollback()
            self.assertTrue(im.discard_unbound(self.db, created))
            self.assertFalse(path.exists())
            self.db.commit()

    def test_links_and_replacement(self):
        old = self.root / "old.webp"
        old.write_bytes(self.photo.data)
        link = self.root / "alias.webp"
        for target in (old, Path("/etc/hosts")):
            link.symlink_to(target)
            with self.assertRaises(im.MissingPhoto):
                im.open_photo(link.name)
            link.unlink()
        name = "a" * 32 + ".webp"
        (self.root / name).write_bytes(self.photo.data)
        self.dir.rmdir()
        self.dir.symlink_to(self.root, target_is_directory=True)
        with self.assertRaises(im.MissingPhoto):
            im.open_photo("v1/" + name)
        self.dir.unlink()
        with im.open_photo(old.name) as opened:
            old.unlink()
            old.write_bytes(b"changed")
            self.assertEqual(opened.read(), self.photo.data)

    def test_sweep(self):
        keep = []
        for status in ("pending", "archived", "rejected"):
            with closing(im.store(self.db, self.photo)) as created:
                key = created.key_for(self.db)
                card = self.card(key)
                card.status = status
                self.db.add(card)
                keep.append(self.root / key)
                self.db.commit()
        with closing(im.store(self.db, self.photo)) as created:
            key = created.key_for(self.db)
            self.db.add(
                Trial(
                    user_id=self.author,
                    card_id=card.id,
                    outcome="mixed",
                    note="test",
                    request_id=uuid4(),
                    photo_key=key,
                )
            )
            self.db.commit()
            keep.append(self.root / key)
        for path in (
            self.root / "old.webp",
            self.dir / (".tmp-" + "1" * 31),
            self.dir / "other.webp",
        ):
            path.write_bytes(self.photo.data)
            keep.append(path)
        link = self.dir / ("0" * 32 + ".webp")
        link.symlink_to(keep[0])
        self.db.add_all([self.card("shared.webp"), self.card("shared.webp")])
        self.db.commit()
        shared = self.root / "shared.webp"
        shared.write_bytes(self.photo.data)
        keep.append(shared)
        for commit in (True, False):
            with closing(im.store(self.db, self.photo)) as created:
                key = created.key_for(self.db)
                self.db.add(self.card(key))
                self.db.flush()
                if commit:
                    self.db.commit()
                    keep.append(self.root / key)
                else:
                    self.db.rollback()
                    orphan = self.root / key
                # Simulate a lost acknowledgement by abandoning the receipt.
                self.assertTrue((self.root / key).exists())
        temp = self.dir / (".tmp-" + "b" * 32)
        temp.touch()
        with patch.object(im.os, "unlink", side_effect=PermissionError):
            self.assertEqual(self.sweep(), (0, 2))
        self.assertTrue(orphan.exists())
        self.assertEqual(self.sweep(), (2, 0))
        self.assertEqual(self.sweep(), (0, 0))
        self.assertFalse(orphan.exists() or temp.exists())
        self.assertTrue(link.is_symlink())
        for path in keep:
            self.assertEqual(path.read_bytes(), self.photo.data)

    def test_failed_store(self):
        for fault in (
            patch.object(im.os, "fsync", side_effect=OSError(errno.ENOSPC, "full")),
            patch.object(im, "_publish", side_effect=OSError),
        ):
            with fault, self.assertRaises(im.StorageError):
                im.store(self.db, self.photo)
            self.db.rollback()
            self.assertEqual(list(self.dir.iterdir()), [])

    def test_nested(self):
        for owner in (self.db, self.db.connection()):
            with owner.begin_nested(), self.assertRaises(im.StorageError):
                im.store(self.db, self.photo)
            with closing(im.store(self.db, self.photo)) as created:
                key = created.key_for(self.db)
                with owner.begin_nested(), self.assertRaises(im.StorageError):
                    created.key_for(self.db)
                self.assertEqual((self.root / key).read_bytes(), self.photo.data)
        self.db.rollback()
        self.assertEqual(self.sweep(), (2, 0))

    def test_collisions(self):
        first = "c" * 32
        with (
            patch.object(im.secrets, "token_hex", side_effect=["f" * 32, first]),
            closing(im.store(self.db, self.photo)) as created,
        ):
            key = created.key_for(self.db)
            with Session(engine) as other:
                with (
                    patch.object(
                        im.secrets, "token_hex", side_effect=["d" * 32, first]
                    ),
                    self.assertRaises(im.StorageError),
                ):
                    im.store(other, prepare("red"))
                with self.assertRaises(im.StorageError):
                    im.discard_unbound(other, key)  # ty: ignore[invalid-argument-type]
                with self.assertRaises(im.StorageError):
                    im.discard_unbound(other, created)
            self.db.add(self.card(key))
            self.db.commit()
            self.assertEqual((self.root / key).read_bytes(), self.photo.data)
        temp = self.dir / (".tmp-" + first)
        temp.write_bytes(b"original")
        with (
            patch.object(im.secrets, "token_hex", return_value=first),
            self.assertRaises(im.StorageError),
        ):
            im.store(self.db, self.photo)
        self.assertEqual(temp.read_bytes(), b"original")

    def test_live_temp_collision(self):
        # Hold the first writer between exclusive creation and publication.
        writing = threading.Event()
        resume = threading.Event()
        sync = im.os.fsync

        def hold(fd):
            if not writing.is_set():
                writing.set()
                self.assertTrue(resume.wait(10))
            return sync(fd)

        token = "8" * 32
        with (
            ThreadPoolExecutor(1) as pool,
            patch.object(im.secrets, "token_hex", return_value=token),
            patch.object(im.os, "fsync", hold),
        ):
            job = pool.submit(self.write)
            try:
                self.assertTrue(writing.wait(5))
                with self.assertRaises(im.StorageError):
                    im.store(self.db, prepare("red"))
                self.db.rollback()
                self.assertEqual(
                    (self.dir / (".tmp-" + token)).read_bytes(), self.photo.data
                )
            finally:
                resume.set()
            self.assertEqual(job.result(10).read_bytes(), self.photo.data)

    def test_missing_referenced(self):
        key1 = "v1/" + "e" * 32 + ".webp"
        key2 = "v1/" + "f" * 32 + ".webp"
        card = self.card(key1)
        self.db.add(card)
        self.db.flush()
        self.db.add(
            Trial(
                user_id=self.author,
                card_id=card.id,
                request_id=uuid4(),
                outcome="mixed",
                note="t",
                photo_key=key2,
            )
        )
        self.db.commit()
        for key in (key1, key2):
            with (
                patch.object(im.secrets, "token_hex", return_value=key[3:35]),
                self.assertRaises(im.StorageError),
            ):
                im.store(self.db, self.photo)
            self.assertFalse((self.root / key).exists())
            self.db.rollback()

    def test_replaced_receipt(self):
        with closing(im.store(self.db, self.photo)) as old:
            key = old.key_for(self.db)
            self.db.rollback()
            self.assertEqual(self.sweep(), (1, 0))
            red = prepare("red")
            with (
                Session(engine) as writer,
                patch.object(im.secrets, "token_hex", return_value=key[3:35]),
                closing(im.store(writer, red)) as new,
            ):
                self.assertEqual(new.key_for(writer), key)
                self.assertFalse(im.discard_unbound(self.db, old))
                self.assertTrue(old._file.closed)
                self.assertEqual((self.root / key).read_bytes(), red.data)
                writer.add(self.card(key))
                writer.commit()
                self.assertEqual((self.root / key).read_bytes(), red.data)

    def test_race_and_sequential_replay(self):
        request = uuid4()
        ready = threading.Barrier(2, timeout=10)

        def write():
            with Session(engine) as db:
                db.execute(text("SET LOCAL statement_timeout='10s'"))
                with closing(im.store(db, prepare())) as created:
                    key = created.key_for(db)
                    ready.wait()
                    db.add(self.card(key, request))
                    try:
                        db.commit()
                        return key
                    except IntegrityError:
                        db.rollback()
                        self.assertTrue(im.discard_unbound(db, created))
                        db.commit()
                        return None

        with ThreadPoolExecutor(2) as pool:
            results = [
                future.result(timeout=20)
                for future in [pool.submit(write), pool.submit(write)]
            ]
        self.assertEqual(results.count(None), 1)
        key = next(x for x in results if x)
        with closing(im.store(self.db, prepare())) as unused:
            existing = self.db.scalars(
                select(Card).where(
                    Card.request_id == request, Card.author_id == self.author
                )
            ).one()
            self.assertEqual(existing.photo_key, key)
            self.db.commit()
            self.assertTrue(im.discard_unbound(self.db, unused))
            self.db.commit()
        self.assertEqual(list(self.dir.iterdir()), [self.root / key])
        self.assertEqual((self.root / key).read_bytes(), self.photo.data)

    def kill(self, pid):
        with engine.connect() as admin:
            self.assertTrue(
                admin.scalar(
                    text("SELECT pg_terminate_backend(:pid,5000)"), {"pid": pid}
                )
            )

    def blocked(self, pid):
        deadline = time.monotonic() + 8
        with engine.connect() as observer:
            while time.monotonic() < deadline:
                if observer.scalar(
                    text(
                        "SELECT EXISTS(SELECT FROM pg_locks WHERE pid=:pid AND locktype='advisory' AND NOT granted)"
                    ),
                    {"pid": pid},
                ):
                    return
                time.sleep(0.03)
        self.fail("no advisory wait")

    def write(self):
        with Session(engine) as db, closing(im.store(db, self.photo)) as created:
            key = created.key_for(db)
            db.add(self.card(key))
            db.commit()
            return self.root / key

    def test_mutual_exclusion(self):
        def action(maintenance, started):
            with Session(engine) as db:
                db.execute(text("SET LOCAL statement_timeout='12s'"))
                started.set_result(db.scalar(text("SELECT pg_backend_pid()")))
                if maintenance:
                    result = im.cleanup(db)
                else:
                    with closing(im.store(db, self.photo)) as created:
                        key = created.key_for(db)
                        db.add(self.card(key))
                        result = self.root / key
                db.commit()
                return result

        with (
            ThreadPoolExecutor(2) as pool,
            closing(im.store(self.db, self.photo)) as created,
        ):
            path = self.root / created.key_for(self.db)
            scanning = Future()
            writing = Future()
            ready = threading.Event()
            resume = threading.Event()
            unlink = im.os.unlink

            def hold(*args, **kwargs):
                ready.set()
                self.assertTrue(resume.wait(10))
                return unlink(*args, **kwargs)

            with patch.object(im.os, "unlink", hold):
                scan = pool.submit(action, True, scanning)
                self.blocked(scanning.result(5))
                self.db.rollback()
                self.assertTrue(ready.wait(5))
                writer = pool.submit(action, False, writing)
                try:
                    self.blocked(writing.result(5))
                    self.assertEqual(list(self.dir.iterdir()), [path])
                finally:
                    resume.set()
                self.assertEqual(scan.result(10), (1, 0))
                self.assertEqual(writer.result(10).read_bytes(), self.photo.data)

    def disconnect_scan(self, stage, candidate):
        with Session(engine) as db:
            pid = db.scalar(text("SELECT pg_backend_pid()"))
            original = im._Guard.references
            written = []

            def interrupted(guard, key=None):
                if guard.db is not db:
                    return original(guard, key)
                if stage == "after":
                    original(guard, key)
                self.kill(pid)
                written.append(self.write())
                return set() if stage == "after" else original(guard, key)

            with (
                patch.object(im._Guard, "references", interrupted),
                self.assertRaises(SQLAlchemyError),
            ):
                im.cleanup(db)
            self.assertTrue(candidate.exists())
            self.assertEqual(written[0].read_bytes(), self.photo.data)

    def test_connection_loss(self):
        candidate = self.dir / ("3" * 32 + ".webp")
        candidate.write_bytes(b"old")
        for stage in ("before", "after"):
            self.disconnect_scan(stage, candidate)
        self.assertEqual(self.sweep(), (1, 0))
        self.assertEqual(len(list(self.dir.iterdir())), 2)
        with closing(im.store(self.db, self.photo)) as created:
            self.kill(self.db.scalar(text("SELECT pg_backend_pid()")))
            with self.assertRaises(SQLAlchemyError):
                created.key_for(self.db)
            self.db.rollback()
            with self.assertRaises(im.StorageError):
                created.key_for(self.db)
        self.assertEqual(self.sweep(), (1, 0))

    def test_disconnect_inside_unlink(self):
        name = "6" * 32
        path = self.dir / (name + ".webp")
        path.write_bytes(b"old")
        pid = self.db.scalar(text("SELECT pg_backend_pid()"))
        unlink = im.os.unlink

        def interrupted(*args, **kwargs):
            self.kill(pid)
            # A separate process must not change this name until unlink completes.
            check = subprocess.run(  # noqa: S603
                [
                    sys.executable,
                    "-c",
                    "import os,fcntl,sys; fd=os.open(sys.argv[1],os.O_DIRECTORY)\ntry: fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)\nexcept BlockingIOError: sys.exit(0)\nsys.exit(1)",
                    str(self.dir),
                ],
                check=False,
                timeout=5,
            )
            self.assertEqual(check.returncode, 0)
            return unlink(*args, **kwargs)

        with (
            patch.object(im.os, "unlink", interrupted),
            self.assertRaises(SQLAlchemyError),
        ):
            im.cleanup(self.db)
            self.db.commit()
        self.db.rollback()
        with patch.object(im.secrets, "token_hex", return_value=name):
            self.assertEqual(self.write(), path)
        self.assertEqual(self.sweep(), (0, 0))
        self.assertEqual(path.read_bytes(), self.photo.data)


if __name__ == "__main__":
    unittest.main(verbosity=2)
