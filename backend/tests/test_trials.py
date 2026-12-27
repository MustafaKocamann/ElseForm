from datetime import UTC, datetime, timedelta
from hashlib import sha256
from uuid import UUID, uuid4

import httpx2
import pytest
from fastapi import HTTPException
from fastapi.exceptions import RequestValidationError
from hypothesis import given
from hypothesis import strategies as st
from PIL import Image
from pydantic import ValidationError
from seed import login, seed_cards
from sqlalchemy import select, update
from test_images import picture

from app.models import Card, Login, Trial
from app.routers import card_form
from app.schemas import TrialInput
from app.services import images


@given(st.integers(min_value=0, max_value=510), st.sampled_from(["ş", "😀"]))
def test_note_bounds_after_trimming(length, char):
    data = {
        "outcome": "negative",
        "request_id": uuid4(),
        "note": "  " + char * length + "\n",
    }
    if 1 <= length <= 500:
        assert TrialInput.model_validate(data).note == char * length
    else:
        with pytest.raises(ValidationError):
            TrialInput.model_validate(data)


def test_resubmit_once_and_repeat_as_new_trial(client, db):
    seed_cards(db)
    login(client, db)
    feed = client.get("/api/cards").json()["items"]
    card_id = feed[0]["id"]
    url = f"/api/cards/{card_id}/trials"
    data = {
        "request_id": str(uuid4()),
        "outcome": "negative",
        "note": "  Fazla ekşi.  ",
    }
    for invalid in (
        {"note": "  "},
        {"note": "a" * 501},
        {"outcome": "bad"},
        {"user_id": 1},
    ):
        assert client.post(url, json=data | invalid).status_code == 422
    first = client.post(url, json=data).json()
    assert first["note"] == "Fazla ekşi."
    assert not first["is_owner"]
    assert client.post(url, json=data).json() == first
    assert client.post(url, json=data | {"note": "Farklı"}).status_code == 409
    other = f"/api/cards/{feed[1]['id']}/trials"
    assert client.post(other, json=data).status_code == 409
    second = client.post(url, json=data | {"request_id": str(uuid4())}).json()
    assert second["id"] != first["id"]
    assert client.get(url).json()["items"][:2] == [second, first]
    assert first not in client.get(other).json()["items"]
    login(client, db, db.get_one(Card, card_id).author_id)
    saved = client.post(url, json=data).json()
    assert saved["is_owner"]
    db.get_one(Card, card_id).status = "archived"
    db.commit()
    replay = client.post(url, json=data)
    assert replay.status_code == 200 and replay.json() == saved
    assert client.post(url, json=data | {"request_id": str(uuid4())}).status_code == 404


def test_concurrent_retries_share_a_single_trial(client, db):
    from concurrent.futures import ThreadPoolExecutor

    seed_cards(db)
    login(client, db)
    card_id = client.get("/api/cards").json()["items"][2]["id"]
    url = f"/api/cards/{card_id}/trials"
    data = {"request_id": str(uuid4()), "outcome": "mixed", "note": "Bir kez."}

    def send(_):
        response = client.post(url, json=data)
        assert response.status_code == 200
        return response.json()

    with ThreadPoolExecutor(max_workers=3) as pool:
        rows = list(pool.map(send, range(3)))
    assert rows[0] == rows[1] == rows[2]
    assert client.get(url).json()["items"] == [rows[0]]


def trial_fields():
    return {
        "request_id": str(uuid4()),
        "outcome": "mixed",
        "note": "  Good  ",
        "photo_equivalent": "true",
    }


def multipart(fields, photo, filename="trial.png"):
    request = httpx2.Request(
        "POST", "http://testserver", data=fields, files={"photo": (filename, photo)}
    )
    return [request.headers["content-type"]], request.read()


def test_trial_form_rejects_text_and_structure_before_decoding(monkeypatch):
    monkeypatch.setattr(
        images, "prepare", lambda stream: pytest.fail("unexpected decode")
    )
    fields = trial_fields()
    for change in (
        {"title": "card"},
        {"minutes": "1"},
        {"note": " "},
        {"note": "n" * 501},
        {"outcome": "bad"},
        {"request_id": "bad"},
        {"photo_alt": "x" * 351},
        {"photo_equivalent": "1"},
        {"photo_equivalent": " true "},
        {"photo_equivalent": "false"},
        {"photo_equivalent": "false", "photo_alt": "  "},
        *({k: "x\x00"} for k in [*fields, "photo_alt"]),
    ):
        with pytest.raises(RequestValidationError):
            card_form.prepare_trial_form(*multipart(fields | change, b"x"))
    for key in fields:
        with pytest.raises(RequestValidationError):
            card_form.prepare_trial_form(
                *multipart({k: v for k, v in fields.items() if k != key}, b"x")
            )
    headers, raw = multipart(fields, b"x")
    boundary = b"--" + headers[0].split("boundary=")[1].encode()
    parts = raw.split(boundary)
    for malformed in (
        raw[:-5],
        raw.replace(b"Good", b"\xff"),
        raw.replace(b"trial.png", b""),
        boundary.join(parts[:-2] + parts[-1:]),
        boundary.join(parts[:1] + parts[1:2] + parts[1:]),
        boundary.join(parts[:-1] + parts[-2:]),
    ):
        with pytest.raises(RequestValidationError):
            card_form.prepare_trial_form(headers, malformed)


def test_trial_form_limits_and_declaration():
    photo = picture().ljust(5_000_000, b" ")
    fields = trial_fields()
    for extra, expected in (
        ({}, None),
        ({"photo_alt": "  "}, None),
        ({"photo_alt": " info "}, "info"),
        ({"photo_equivalent": "false", "photo_alt": " " + "a" * 350}, "a" * 350),
    ):
        form, prepared = card_form.prepare_trial_form(*multipart(fields | extra, photo))
        assert form.note == "Good" and form.photo_alt == expected
        assert form.photo_equivalent is (
            extra.get("photo_equivalent", "true") == "true"
        )
        assert prepared.digest == sha256(photo).digest()
    with pytest.raises(HTTPException) as error:
        card_form.prepare_trial_form(*multipart(fields, photo + b"x"))
    assert error.value.status_code == 413
    for bad in (
        b"bad",
        picture((10001, 1)),
        picture((5001, 5000)),
        picture(save_all=True, append_images=[Image.new("RGB", (50, 40), "red")]),
    ):
        with pytest.raises(RequestValidationError) as invalid:
            card_form.prepare_trial_form(*multipart(fields, bad))
        assert invalid.value.errors()[0]["loc"] == ("body", "photo")


def test_multipart_line_breaks_count_once():
    # Browsers encode each line break in a multipart text field as CRLF.
    photo = picture()
    for prepare, fields, limits in (
        (
            card_form.prepare_trial_form,
            trial_fields(),
            {"note": 500, "photo_alt": 350},
        ),
        (
            card_form.prepare_form,
            {
                "request_id": str(uuid4()),
                "category": "food",
                "title": "t",
                "photo_equivalent": "true",
            },
            {"steps": 800, "difference": 240, "materials": 300, "photo_alt": 350},
        ),
    ):
        text = {key: "a\n" * (limit // 2 - 1) + "ab" for key, limit in limits.items()}
        wire = {key: value.replace("\n", "\r\n") for key, value in text.items()}
        form, _ = prepare(*multipart(fields | wire, photo))
        assert {key: getattr(form, key) for key in text} == text
        for key, value in wire.items():
            with pytest.raises(RequestValidationError):
                prepare(*multipart(fields | wire | {key: value + "a"}, photo))


def test_trial_upload_access_and_limits(client, db, monkeypatch):
    seed_cards(db)
    card_id = db.scalars(select(Card.id)).first()
    url = f"/api/cards/{card_id}/trials"
    upload = url + "/with-photo"
    fields = trial_fields()
    data = {key: fields[key] for key in ("note", "outcome", "request_id")}
    files = {"photo": ("t.png", picture())}

    def check(status, **options):
        assert client.post(url, json=data, **options).status_code == status
        assert (
            client.post(upload, data=fields, files=files, **options).status_code
            == status
        )

    monkeypatch.setattr(images, "store", lambda *args: pytest.fail("unexpected store"))
    check(401)
    actor = login(client, db)
    token = client.headers.pop("x-csrf-token")
    check(403)
    client.headers["x-csrf-token"] = token
    check(401, headers={"x-csrf-token": "bad"})
    check(403, headers={"origin": "wrong"})
    origin = client.headers.pop("origin")
    check(403)
    client.headers["origin"] = origin
    assert client.post(url, json=fields).status_code == 422
    assert client.post(url, data=fields, files=files).status_code == 422
    assert client.post(upload, json=data).status_code == 422
    for extra in (
        {"user_id": "1"},
        {"author_id": "2"},
        {"photo_key": "bad"},
        {"photo_sha256": "bad"},
        {"photo_alt": "x\x00"},
    ):
        assert client.post(upload, data=fields | extra, files=files).status_code == 422
    for size, expected in [(5_100_000, 422), (5_100_001, 413)]:
        assert (
            client.post(
                upload, content=iter([b"x" * 5_000_000, b"x" * (size - 5_000_000)])
            ).status_code
            == expected
        )
    prepare = images.prepare

    def expire(stream):
        result = prepare(stream)
        db.execute(
            update(Login)
            .where(Login.user_id == actor)
            .values(expires_at=datetime.now(UTC) - timedelta(seconds=1))
        )
        db.commit()
        return result

    monkeypatch.setattr(images, "prepare", expire)
    assert client.post(upload, data=fields, files=files).status_code == 401
    check(401)
    assert not db.scalars(select(Trial).where(Trial.user_id == actor)).all()


def test_trial_photo_retry_identity_and_visibility(client, db, monkeypatch):
    seed_cards(db)
    source, target = db.scalars(select(Card).limit(2)).all()
    actor = login(client, db, source.author_id)
    fields = trial_fields() | {"photo_alt": "  Detail "}
    photo = picture()
    row = Trial(
        card_id=source.id,
        user_id=actor,
        request_id=UUID(fields["request_id"]),
        note="Good",
        outcome="mixed",
        photo_key="private.webp",
        photo_equivalent=True,
        photo_alt="Detail",
        photo_sha256=sha256(photo).digest(),
    )
    db.add(row)
    db.commit()

    def send(card=source, change=None, raw=photo):
        return client.post(
            f"/api/cards/{card.id}/trials/with-photo",
            data=fields | (change or {}),
            files={"photo": ("other.png", raw)},
        )

    def plain(card):
        return client.post(
            f"/api/cards/{card.id}/trials",
            json={k: fields[k] for k in ("note", "outcome", "request_id")},
        )

    monkeypatch.setattr(images, "store", lambda *args: pytest.fail("unexpected store"))
    view = send().json()
    assert view["id"] == row.id and view["is_owner"]
    assert view["photo_alt"] == "Detail" and view["photo_equivalent"] is True
    assert view["photo"] == f"/api/cards/{source.id}/trials/{row.id}/photo"
    assert send(change={"photo_alt": "Detail"}).json() == view
    for change in (
        {"photo_alt": "new"},
        {"photo_equivalent": "false"},
        {"note": "new"},
        {"outcome": "negative"},
    ):
        assert send(change=change).status_code == 409
    assert send(raw=photo + b" ").status_code == 409
    assert plain(source).status_code == 409
    row.photo_sha256 = None
    db.commit()
    assert send().status_code == 409
    source.status = "archived"
    db.commit()
    for handler in (plain, send):
        assert handler(source).status_code == 409
        conflict = handler(target)
        assert conflict.status_code == 409
        assert "private.webp" not in conflict.text and "Detail" not in conflict.text
    other = login(client, db)
    assert other != actor
    result = plain(target)
    assert result.status_code == 200
    assert all(
        result.json()[k] is None for k in ("photo", "photo_alt", "photo_equivalent")
    )
    assert send(target).status_code == 409


def test_archived_card_confirms_only_its_own_saved_trial(client, db):
    seed_cards(db)
    source, target = db.scalars(select(Card).limit(2)).all()
    data = {"request_id": str(uuid4()), "outcome": "mixed", "note": "Good"}

    def send(card, change=None):
        return client.post(f"/api/cards/{card.id}/trials", json=data | (change or {}))

    login(client, db)
    saved = send(source)
    assert saved.status_code == 200
    for card in (source, target):
        card.status = "archived"
    db.commit()
    assert send(source).json() == saved.json()
    assert send(source, {"note": "New"}).status_code == 409
    missing = client.post("/api/cards/999999/trials", json=data)
    assert missing.status_code == 404
    # The same request on another archived card must not reveal that card.
    assert send(target).status_code == 404
    assert send(target).json() == missing.json()
    source.status = "closed"
    db.commit()
    assert send(source).status_code == 404
    source.status = "archived"
    db.commit()
    login(client, db)
    assert send(source).status_code == 404
    assert send(source).json() == missing.json()
    assert len(db.scalars(select(Trial).where(Trial.note == "Good")).all()) == 1
