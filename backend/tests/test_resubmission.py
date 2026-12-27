import hashlib
from datetime import UTC, datetime
from uuid import uuid4

import pytest
from seed import login
from sqlalchemy import select
from test_card_creation import PHOTO
from test_card_creation import fields as creation_fields
from test_card_creation import send as create
from test_cards import member
from test_images import picture

from app.models import Card, Login, Review
from app.routers import card_form
from app.services import images

DIGEST = hashlib.sha256(PHOTO).digest()
FORM = {
    "submission": "1",
    "category": "life_hacks",
    "title": "New title",
    "difference": "New difference",
    "steps": "New steps",
    "materials": "New materials",
    "minutes": "5",
    "photo_equivalent": "false",
    "photo_alt": "New description",
}


@pytest.fixture(autouse=True)
def no_file_writes(monkeypatch):
    monkeypatch.setattr(images, "store", lambda *args: pytest.fail("unexpected store"))


def send(client, card_id, data, photo=None, **options):
    # A bare field keeps the request multipart when there is no photo.
    files: dict[str, tuple] = {key: (None, value) for key, value in data.items()}
    if photo is not None:
        files["photo"] = ("private.bin", photo, "image/webp")
    return client.post(f"/api/cards/{card_id}/resubmit", files=files, **options)


def rejected(db, author, **values):
    data = {
        "request_id": uuid4(),
        "category": "food",
        "title": "Old",
        "difference": "d",
        "steps": "s",
        "photo_key": "food.webp",
        "photo_equivalent": True,
        "photo_sha256": DIGEST,
        "status": "rejected",
    }
    card = Card(author_id=author, **data | values)
    db.add(card)
    db.commit()
    return card


def snapshot(db, card):
    db.expire_all()
    return {column.key: getattr(card, column.key) for column in Card.__table__.columns}


def resubmitted(db, author, *, photo, status="pending"):
    """A card whose first correction, sent with FORM, is already saved."""
    return rejected(
        db,
        author,
        **FORM
        | {
            "submission": 2,
            "minutes": 5,
            "photo_equivalent": False,
            "resubmit_photo": photo,
            "status": status,
            "published_at": datetime.now(UTC),
        },
    )


def test_correction_replaces_the_text_and_keeps_the_photo(client, db):
    author, reviewer = login(client, db), member(db, "reviewer")
    card = rejected(db, author)
    db.add(
        Review(
            card_id=card.id,
            reviewer_id=reviewer,
            submission=1,
            decision="rejected",
            reason="r",
        )
    )
    db.commit()
    before = snapshot(db, card)
    response = send(client, card.id, FORM | {"title": "  New title "})
    assert response.status_code == 200
    changed = {
        "submission": 2,
        "status": "pending",
        "resubmit_photo": False,
        "category": "life_hacks",
        "title": "New title",
        "difference": "New difference",
        "steps": "New steps",
        "materials": "New materials",
        "minutes": 5,
        "photo_equivalent": False,
        "photo_alt": "New description",
    }
    assert snapshot(db, card) == before | changed
    view = response.json()
    assert view["photo"] == f"/api/cards/{card.id}/photo"
    assert (view["status"], view["submission"], view["reason"]) == ("pending", 2, None)
    assert client.get("/api/me/cards").json()["items"] == [view]

    # Optional fields left out of a later correction are cleared.
    card.status = "rejected"
    db.commit()
    short = {
        key: value
        for key, value in FORM.items()
        if key not in ("materials", "minutes", "photo_alt")
    }
    again = send(
        client, card.id, short | {"submission": "2", "photo_equivalent": "true"}
    )
    assert again.status_code == 200 and again.json()["submission"] == 3
    assert again.json()["materials"] is again.json()["minutes"] is None
    assert again.json()["photo_alt"] is None


def test_access_and_field_limits_leave_the_card_unchanged(client, db):
    author = member(db)
    card = rejected(db, author)
    before = snapshot(db, card)
    assert send(client, card.id, FORM).status_code == 401
    missing = None
    for user in (member(db), member(db, "reviewer")):
        login(client, db, user)
        missing = send(client, 999999, FORM)
        response = send(client, card.id, FORM)
        assert response.status_code == missing.status_code == 404
        assert response.json() == missing.json()
    login(client, db, author)
    token = client.headers.pop("x-csrf-token")
    assert send(client, card.id, FORM).status_code == 403
    client.headers["x-csrf-token"] = token
    wrong = send(client, card.id, FORM, headers={"origin": "http://other.invalid"})
    assert wrong.status_code == 403

    for key, value, code in (
        ("title", " ", "too_short"),
        ("title", "x" * 81, "too_long"),
        ("difference", "x" * 241, "too_long"),
        ("steps", "x" * 801, "too_long"),
        ("steps", "x\0", "invalid"),
        ("materials", "x" * 301, "too_long"),
        ("minutes", "0", "invalid"),
        ("category", "other", "invalid"),
        ("photo_equivalent", "1", "invalid"),
        ("photo_alt", "x" * 351, "too_long"),
        ("photo_alt", " ", "required"),
        ("submission", "0", "invalid"),
        ("submission", "1.0", "invalid"),
        ("submission", "+1", "invalid"),
        ("submission", str(2**31), "invalid"),
    ):
        response = send(client, card.id, FORM | {key: value})
        assert response.status_code == 422, (key, value)
        assert response.json() == {"detail": [{"field": key, "code": code}]}
    for key in FORM.keys() - {"materials", "minutes"}:
        response = send(client, card.id, {k: v for k, v in FORM.items() if k != key})
        assert response.json() == {"detail": [{"field": key, "code": "required"}]}
    for key in ("request_id", "status", "author_id"):
        response = send(client, card.id, FORM | {key: str(uuid4())})
        assert response.json() == {"detail": [{"field": "request", "code": "invalid"}]}
    bad = send(client, card.id, FORM, b"bad")
    assert bad.json() == {"detail": [{"field": "photo", "code": "invalid"}]}
    assert send(client, card.id, FORM, b"x" * 5_000_001).status_code == 413
    assert snapshot(db, card) == before


def test_only_the_rejected_submission_can_be_corrected(client, db):
    author = login(client, db)
    for status in ("pending", "published", "archived", "closed"):
        card = rejected(db, author, status=status, published_at=datetime.now(UTC))
        before = snapshot(db, card)
        response = send(client, card.id, FORM)
        assert response.status_code == (404 if status == "closed" else 409)
        assert snapshot(db, card) == before
    card = rejected(db, author, submission=3)
    before = snapshot(db, card)
    for submission in ("1", "2", "4"):
        body = FORM | {"submission": submission}
        assert send(client, card.id, body).status_code == 409
    assert snapshot(db, card) == before


@pytest.mark.parametrize("photo", [None, PHOTO])
def test_repeat_returns_the_current_status_only_when_everything_matches(
    client, db, photo
):
    author, reviewer = login(client, db), member(db, "reviewer")
    card = resubmitted(db, author, photo=photo is not None)
    db.add(
        Review(
            card_id=card.id,
            reviewer_id=reviewer,
            submission=2,
            decision="rejected",
            reason="Second reason",
        )
    )
    db.commit()
    for status in ("pending", "published", "archived", "rejected"):
        card.status = status
        db.commit()
        before = snapshot(db, card)
        response = send(client, card.id, FORM, photo)
        assert response.status_code == 200
        view = response.json()
        assert (view["status"], view["submission"]) == (status, 2)
        if status == "rejected":
            assert view["reason"] == "Second reason"
        for key, value in {
            "category": "food",
            "title": "Other",
            "difference": "Other",
            "steps": "Other",
            "materials": "",
            "minutes": "6",
            "photo_equivalent": "true",
            "photo_alt": "Other",
        }.items():
            assert send(client, card.id, FORM | {key: value}, photo).status_code == 409
        other = None if photo else PHOTO
        assert send(client, card.id, FORM, other).status_code == 409
        if photo:
            assert send(client, card.id, FORM, photo + b" ").status_code == 409
        assert snapshot(db, card) == before
    card.status = "closed"
    db.commit()
    assert send(client, card.id, FORM, photo).status_code == 404


def test_original_creation_request_cannot_replace_a_correction(client, db):
    author = login(client, db)
    form = creation_fields()
    card = rejected(
        db,
        author,
        **form | {"photo_equivalent": False},
    )
    assert create(client, form).status_code == 200
    assert send(client, card.id, FORM).status_code == 200
    assert create(client, form).status_code == 409
    assert [row.id for row in db.scalars(select(Card))] == [card.id]


def test_session_is_checked_again_after_the_upload(client, db, monkeypatch):
    author = login(client, db)
    card = rejected(db, author)
    before = snapshot(db, card)
    prepare = images.prepare

    def revoke(stream):
        db.delete(db.scalars(select(Login)).one())
        db.commit()
        return prepare(stream)

    monkeypatch.setattr(images, "prepare", revoke)
    assert send(client, card.id, FORM, picture()).status_code == 401
    assert snapshot(db, card) == before


def test_corrections_share_the_two_upload_slots(client, db):
    card = rejected(db, login(client, db))
    with card_form._uploads, card_form._uploads:
        busy = send(client, card.id, FORM)
    assert busy.status_code == 503 and busy.headers["retry-after"] == "1"
    assert send(client, card.id, FORM).status_code == 200
