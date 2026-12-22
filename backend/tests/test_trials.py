from hashlib import sha256
from uuid import uuid4

import httpx2
import pytest
from fastapi import HTTPException
from fastapi.exceptions import RequestValidationError
from hypothesis import given
from hypothesis import strategies as st
from PIL import Image
from pydantic import ValidationError
from seed import login, seed_cards
from test_images import picture

from app.models import Card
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
    assert client.post(url, json=data).json()["is_owner"]
    db.get_one(Card, card_id).status = "archived"
    db.commit()
    assert client.post(url, json=data).status_code == 404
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
