import asyncio
import hashlib
from datetime import UTC, datetime
from pathlib import Path
from threading import Event
from uuid import uuid4

import pytest
from fastapi import Request, Response
from seed import login, seed_cards
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.requests import ClientDisconnect

from app.models import Card, Login, Review
from app.routers import cards, trials
from app.services import images

URL = "/api/cards"
MINE = "/api/me/cards"
PHOTO = (Path(__file__).parent / "fixtures/food.webp").read_bytes()


def fields():
    return {
        "request_id": str(uuid4()),
        "category": "food",
        "title": "t",
        "difference": "d",
        "steps": "s",
        "photo_equivalent": "false",
        "photo_alt": "a",
    }


def send(client, data, photo=PHOTO, **options):
    return client.post(
        URL, data=data, files={"photo": ("private.bin", photo, "text/plain")}, **options
    )


def test_form_limits_and_private_errors(client, db, caplog, monkeypatch):
    assert send(client, {}).status_code == 401
    login(client, db)
    token = client.headers.pop("x-csrf-token")
    assert send(client, {}).status_code == 403
    client.headers["x-csrf-token"] = token
    assert send(client, {}, headers={"origin": "wrong"}).status_code == 403
    assert send(client, {}, headers={"x-csrf-token": "wrong"}).status_code == 401
    form = fields()
    marker = uuid4().hex
    for key, value in [
        ("title", " "),
        ("title", "x" * 81),
        ("steps", "s" * 801),
        ("difference", "d" * 241),
        ("materials", "m" * 301),
        ("steps", "s\x00"),
        ("minutes", "2147483648"),
        ("minutes", "0"),
        ("minutes", "1.0"),
        ("minutes", "+1"),
        ("minutes", "1e2"),
        ("category", marker),
        ("request_id", "bad-" + marker),
        ("photo_alt", "a" * 351),
        ("photo_alt", "   "),
        ("photo_equivalent", "1"),
        ("photo_equivalent", " true "),
        ("author_id", marker),
        ("status", marker),
        ("outcome", "positive"),
        ("note", marker),
    ]:
        response = send(client, form | {key: value})
        assert response.status_code == 422, key
        assert marker not in response.text
        assert response.headers["cache-control"] == "private, no-store"
        assert response.json()["detail"][0]["field"] == (
            key if key in form or key in ("minutes", "materials") else "request"
        )
    for key in form:
        response = send(client, {k: v for k, v in form.items() if k != key})
        assert response.json() == {"detail": [{"field": key, "code": "required"}]}
    assert send(client, form, b"bad").status_code == 422
    assert send(client, form, b"x" * 5_000_001).status_code == 413
    assert (
        client.post(URL, content=iter([b"x" * 5_000_000, b"x" * 100001])).status_code
        == 413
    )

    def fail(*args):
        raise images.Busy(marker)

    original = images.prepare
    monkeypatch.setattr(images, "prepare", fail)
    busy = send(client, form)
    assert busy.status_code == 503 and busy.headers["retry-after"] == "1"
    assert marker not in busy.text + caplog.text
    monkeypatch.setattr(images, "prepare", original)

    def unavailable(*args):
        raise images.StorageError(marker)

    monkeypatch.setattr(images, "store", unavailable)
    failed = send(client, form)
    assert failed.status_code == 503 and "retry-after" not in failed.headers
    assert marker not in failed.text + caplog.text
    assert not db.scalars(select(Card)).all()


def test_multipart_structure(client, db, caplog):
    login(client, db)
    form = fields()
    marker = uuid4().hex
    request = client.build_request(
        "POST", URL, data=form, files={"photo": (marker, PHOTO)}
    )
    raw = request.read()
    content_type = request.headers["content-type"]
    boundary = content_type.split("boundary=")[1].encode()
    name = b'name="title"'
    for body, typ in [
        (raw[:-6], content_type),
        (
            raw.replace(
                name, name + b"\r\nContent-Type: text/plain; charset=utf8; charset=utf8"
            ),
            content_type,
        ),
        (raw + raw, content_type),
        (raw, content_type + "; boundary=b"),
        (raw, content_type + "; boundary=" + boundary.decode()),
        (raw.replace(name, name + b"; " + name), content_type),
        (
            raw.replace(name, name + b"\r\nContent-Disposition: form-data; " + name),
            content_type,
        ),
        (raw.replace(name, name + b"\r\nContent-Type: multipart/mixed"), content_type),
        (
            raw.replace(name, name + b"\r\nContent-Type: a\r\nContent-Type: b"),
            content_type,
        ),
        (raw.replace(name, name + b'; filename="x"'), content_type),
        (raw.replace(name, b'name="steps"'), content_type),
        (raw.replace(b"\r\nt\r\n", b"\r\n\xff\r\n"), content_type),
        (raw.replace(marker.encode(), b""), content_type),
        (raw.replace(boundary, b"bad"), content_type),
    ]:
        r = client.post(URL, content=body, headers={"content-type": typ})
        assert r.status_code == 422 and marker not in r.text
    duplicate = client.post(
        URL, content=raw, headers=[("content-type", content_type)] * 2
    )
    assert duplicate.status_code == 422
    for second in ("photo", "other"):
        r = client.post(
            URL,
            data=form,
            files=[("photo", (marker, PHOTO)), (second, (marker, PHOTO))],
        )
        assert r.status_code == 422
    assert marker not in caplog.text
    assert not db.scalars(select(Card)).all()


def test_shared_capacity_before_body_and_until_worker_exit(client, db, monkeypatch):
    seed_cards(db)
    actor = login(client, db)
    card_id = client.get(URL).json()["items"][0]["id"]
    history = f"{URL}/{card_id}/trials"
    upload = history + "/with-photo"
    form = client.build_request(
        "POST", URL, data=fields(), files={"photo": ("x", PHOTO)}
    )
    body = form.read()

    def assert_busy():
        def unread():
            pytest.fail("Busy upload consumed a body chunk")
            yield b""

        for path in (URL, upload):
            response = client.post(path, content=unread())
            assert response.status_code == 503
            assert response.headers["retry-after"] == "1"

    async def exercise():
        reading_card, reading_trial = asyncio.Event(), asyncio.Event()
        send_body, disconnect = asyncio.Event(), asyncio.Event()
        preparing, finish = Event(), Event()

        async def receive_card():
            reading_card.set()
            await send_body.wait()
            return {"type": "http.request", "body": body}

        async def receive_trial():
            reading_trial.set()
            await disconnect.wait()
            return {"type": "http.disconnect"}

        def prepare(stream):
            preparing.set()
            assert finish.wait(10)
            raise images.InvalidImage

        monkeypatch.setattr(images, "prepare", prepare)
        scope = {
            "type": "http",
            "headers": [(b"content-type", form.headers["content-type"].encode())],
        }
        with Session(db.get_bind()) as other:
            card = asyncio.create_task(
                cards.create(Request(scope, receive_card), Response(), db, actor)
            )
            trial = asyncio.create_task(
                trials.create_with_photo(
                    card_id,
                    Request(scope.copy(), receive_trial),
                    Response(),
                    other,
                    actor,
                )
            )
            try:
                async with asyncio.timeout(10):
                    await reading_card.wait()
                    await reading_trial.wait()
                await asyncio.wait_for(asyncio.to_thread(assert_busy), timeout=5)
                data = {"note": "ok", "outcome": "mixed", "request_id": str(uuid4())}
                assert client.post(history, json=data).status_code == 200
                send_body.set()
                assert await asyncio.to_thread(preparing.wait, 10)
                card.cancel()
                await asyncio.sleep(0)
                assert not card.done()
                await asyncio.wait_for(asyncio.to_thread(assert_busy), timeout=5)
                disconnect.set()
                with pytest.raises(ClientDisconnect):
                    await trial
                for path in (upload, URL):
                    assert client.post(path, content=b"bad").status_code == 422
            finally:
                finish.set()
                disconnect.set()
                send_body.set()
                await asyncio.gather(card, trial, return_exceptions=True)
            assert card.cancelled()

    # A second pair must still have exactly two slots after every failure path.
    asyncio.run(exercise())
    asyncio.run(exercise())


def test_session_rechecked_after_processing(client, db, monkeypatch):
    login(client, db)
    prepare = images.prepare

    def revoke(stream):
        with db.begin():
            db.delete(db.scalars(select(Login)).one())
        return prepare(stream)

    monkeypatch.setattr(images, "prepare", revoke)
    assert send(client, fields()).status_code == 401
    assert not db.scalars(select(Card)).all()


def test_replay_and_author_access(client, db, monkeypatch):
    monkeypatch.setenv("CARD_PHOTO_DIR", str(Path(__file__).parent / "fixtures"))
    assert client.get(MINE).status_code == 401
    author = login(client, db)
    form = fields()

    def existing():
        data = fields() | {"photo_equivalent": False}
        data.pop("request_id")
        return Card(**data, author_id=author, request_id=uuid4(), photo_key="food.webp")

    rows = [existing() for _ in range(15)]
    card = rows[-1]
    card.request_id = form["request_id"]
    rows[0].status = "published"
    rows[0].published_at = datetime.now(UTC)
    rows[1].status = "rejected"
    rows[2].status = "archived"
    db.add_all(rows)
    db.commit()
    assert send(client, form).status_code == 409
    card.photo_sha256 = hashlib.sha256(PHOTO).digest()
    db.commit()
    replay = send(client, form)
    assert replay.status_code == 200
    url = f"{URL}/{card.id}"
    assert replay.json()["photo"] == url + "/photo"
    assert client.get(url + "/photo").status_code == 200
    first = client.get(MINE).json()
    assert len(first["items"]) == 12 and first["items"][0] == replay.json()
    params = {"cursor": first["next_cursor"]}
    second = client.get(MINE, params=params).json()
    assert [(c["id"], c["status"]) for c in second["items"]] == [
        (rows[2].id, "archived"),
        (rows[1].id, "rejected"),
        (rows[0].id, "published"),
    ]
    assert second["next_cursor"] is None
    assert client.get(MINE, params={"cursor": "bad"}).status_code == 422
    for own in rows[1:3]:
        assert client.get(f"{URL}/{own.id}/photo").status_code == 200
        assert (
            send(client, form | {"request_id": str(own.request_id)}).status_code == 409
        )
    for key, value in {
        "category": "life_hacks",
        "title": "T",
        "difference": "D",
        "steps": "S",
        "materials": "m",
        "minutes": "1",
        "photo_alt": "b",
        "photo_equivalent": "true",
    }.items():
        assert send(client, form | {key: value}).status_code == 409
    assert send(client, form | {"title": " "}).status_code == 422
    for account in range(2):
        if account:
            login(client, db)
            assert client.get(MINE).json()["items"] == []
            assert client.get(MINE, params=params).json()["items"] == []
            assert client.get(url + "/photo").status_code == 404
        assert (
            client.get(url).status_code
            == client.get(url + "/trials").status_code
            == 404
        )
        assert client.put(f"/api/me/bookmarks/{card.id}").status_code == 404
        assert (
            client.post(
                url + "/trials",
                json={"note": "a", "outcome": "mixed", "request_id": str(uuid4())},
            ).status_code
            == 404
        )
        feed = client.get(URL).json()["items"]
        assert len(feed) == 1 and feed[0]["photo_alt"] == "a"
        assert client.get(f"{URL}/{rows[0].id}").json()["photo_equivalent"] is False


def test_creation_retry_returns_the_current_card_until_it_is_closed(
    client, db, monkeypatch
):
    monkeypatch.setattr(images, "store", lambda *args: pytest.fail("unexpected store"))
    author = login(client, db)
    form = fields()
    card = Card(
        **form | {"photo_equivalent": False},
        author_id=author,
        photo_key="food.webp",
        photo_sha256=hashlib.sha256(PHOTO).digest(),
        status="rejected",
    )
    db.add(card)
    db.flush()
    db.add(
        Review(
            card_id=card.id,
            reviewer_id=author,
            submission=1,
            decision="rejected",
            reason="r",
        )
    )
    db.commit()
    for status, reason in (("rejected", "r"), ("archived", None)):
        if status == "archived":
            card.submission = 2
        card.status = status
        db.commit()
        replay = send(client, form)
        assert replay.status_code == 200
        view = replay.json()
        assert (view["id"], view["status"], view["reason"]) == (card.id, status, reason)
        assert client.get(MINE).json()["items"] == [view]
        assert send(client, form | {"title": "T"}).status_code == 409
    card.status = "closed"
    db.commit()
    assert send(client, form).status_code == 404
    assert send(client, form | {"title": "T"}).status_code == 404
