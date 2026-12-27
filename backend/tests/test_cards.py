import hashlib
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import pytest
from seed import login, seed_cards
from sqlalchemy import select

from app.models import Bookmark, Card, Review, Trial, User
from app.services import images


def test_private_feed_detail_and_photos(client, db, monkeypatch):
    monkeypatch.setenv("CARD_PHOTO_DIR", str(Path(__file__).parent / "fixtures"))
    seed_cards(db)
    url = "/api/cards"
    assert client.get(url).status_code == 401
    login(client, db)
    page = client.get(url).json()
    first = page["items"][0]
    assert len(page["items"]) == 12
    assert first["title"] == "Limonlu nohut salatası"
    assert "steps" not in first
    assert first["is_saved"] is False
    assert client.get(first["photo"]).headers["content-type"] == "image/webp"
    ids = {item["id"] for item in page["items"]}
    for count in (12, 12, 1):
        page = client.get(url, params={"cursor": page["next_cursor"]}).json()
        assert len(page["items"]) == count
        ids.update(row["id"] for row in page["items"])
    assert len(ids) == 37
    assert not page["next_cursor"]
    assert client.get(url + "?cursor=bad").status_code == 422
    assert client.get(url + "?category=other").status_code == 422
    assert all(
        row["category"] == "life_hacks"
        for row in client.get(url + "?category=life_hacks").json()["items"]
    )
    detail = url + "/" + str(first["id"])
    card = client.get(detail).json()
    assert card["steps"]
    assert card["trials"]["items"][0]["is_owner"]
    assert len(card["trials"]["items"]) == 5
    assert (
        len(
            client.get(
                detail + "/trials", params={"cursor": card["trials"]["next_cursor"]}
            ).json()["items"]
        )
        == 1
    )
    hidden = Card(
        author_id=1,
        request_id=uuid4(),
        title="Bekliyor",
        category="food",
        photo_key="food.webp",
        steps="karıştır",
        difference="az",
        status="pending",
    )
    db.add(hidden)
    db.commit()
    for suffix in ("", "/trials", "/photo"):
        assert client.get(f"{url}/{hidden.id}{suffix}").status_code == 404
    assert client.get(url, headers={"x-csrf-token": "expired"}).status_code == 401
    client.cookies.clear()
    assert client.get(first["photo"]).status_code == 401


def test_photo_access_and_errors(client, db, tmp_path, monkeypatch, caplog):
    monkeypatch.setenv("CARD_PHOTO_DIR", str(tmp_path))
    seed_cards(db)
    login(client, db)
    card = db.scalars(select(Card)).first()
    url = f"/api/cards/{card.id}/photo"
    data = (Path(__file__).parent / "fixtures" / "food.webp").read_bytes()
    (tmp_path / "v1").mkdir()
    (tmp_path / "bad.webp").write_bytes(b"private-gps")
    (tmp_path / "v1" / (".tmp-" + "1" * 32)).write_bytes(data)
    (tmp_path / "v1" / "bad.webp").write_bytes(data)
    for key in (
        "bad.webp",
        "missing.webp",
        "../outside.webp",
        "v1/.tmp-" + "1" * 32,
        "v1/bad.webp",
        "v1/../bad.webp",
    ):
        card.photo_key = key
        db.commit()
        response = client.get(url)
        assert response.status_code == 404
        assert response.headers["cache-control"] == "private, no-store"
        assert "private-gps" not in response.text
    for key in ("food.webp", "v1/" + "a" * 32 + ".webp"):
        (tmp_path / key).write_bytes(data)
        card.photo_key = key
        db.commit()
        response = client.get(url)
        assert response.status_code == 200 and response.content == data
        assert response.headers["content-type"] == "image/webp"
        assert response.headers["cache-control"] == "private, no-store"

    markers = (
        str(tmp_path),
        "private-gps",
        hashlib.sha256(data).hexdigest(),
        data.hex(),
        client.headers["X-CSRF-Token"],
        *client.cookies.values(),
    )

    def fail(*args):
        raise PermissionError(" ".join(markers))

    monkeypatch.setattr(images, "_read_file", fail)
    response = client.get(url)
    assert response.status_code == 503 and response.json() == {"detail": "unavailable"}
    for marker in markers:
        assert marker not in response.text
        assert marker not in caplog.text
    doc = client.get("/openapi.json").json()["paths"]["/api/cards/{card_id}/photo"][
        "get"
    ]["responses"]
    assert {"401", "404", "503"} <= doc.keys()
    assert "image/webp" in doc["200"]["content"]


def test_trial_photo_history_and_access(client, db, tmp_path, monkeypatch, caplog):
    monkeypatch.setenv("CARD_PHOTO_DIR", str(tmp_path))
    data = (Path(__file__).parent / "fixtures/food.webp").read_bytes()
    key = "v1/" + uuid4().hex + ".webp"
    (tmp_path / "v1").mkdir()
    (tmp_path / key).write_bytes(data)
    (tmp_path / "legacy.webp").write_bytes(data)
    seed_cards(db)
    card, other = db.scalars(
        select(Card).order_by(Card.published_at.desc()).limit(2)
    ).all()
    rows = db.scalars(
        select(Trial)
        .where(Trial.card_id == card.id)
        .order_by(Trial.created_at.desc(), Trial.id.desc())
    ).all()
    assert len(rows) == 6
    rows[0].photo_key = "legacy.webp"
    rows[1].photo_alt = "Ignored without a key"
    rows[1].photo_equivalent = True
    digest = hashlib.sha256(data).digest()
    for row in rows[4:]:
        row.photo_key = key
        row.photo_sha256 = digest
        row.photo_equivalent = False
        row.photo_alt = f"Result {row.id}"
    db.commit()

    detail = f"/api/cards/{card.id}"
    history = detail + "/trials"
    legacy = f"{history}/{rows[0].id}/photo"
    assert client.get(legacy).status_code == 401
    replays = []
    for row in rows[4:]:
        login(client, db, row.user_id)
        response = client.post(
            history + "/with-photo",
            data={
                "request_id": str(row.request_id),
                "note": row.note,
                "outcome": row.outcome,
                "photo_equivalent": "false",
                "photo_alt": row.photo_alt,
            },
            files={"photo": ("result.webp", data, "image/webp")},
        )
        assert response.status_code == 200
        replays.append(response.json())

    login(client, db)
    first = client.get(detail).json()["trials"]
    assert first == client.get(history).json()
    assert len(first["items"]) == 5
    last = client.get(history, params={"cursor": first["next_cursor"]}).json()
    assert last["next_cursor"] is None
    views = first["items"] + last["items"]
    assert views[4:] == replays
    assert [v["id"] for v in views] == [r.id for r in rows]
    for view, row in zip(views, rows, strict=True):
        assert view["is_owner"] == (row.user_id == card.author_id)
        assert "photo_key" not in view and "photo_sha256" not in view
        if row.photo_key is None:
            assert view["photo"] is None
            assert view["photo_alt"] is None
            assert view["photo_equivalent"] is None
            continue
        assert view["photo_alt"] == row.photo_alt
        assert view["photo_equivalent"] is row.photo_equivalent
        assert view["photo"] == f"{history}/{row.id}/photo"
        image = client.get(view["photo"])
        assert image.status_code == 200 and image.content == data
        assert image.headers["content-type"] == "image/webp"
        assert image.headers["cache-control"] == "private, no-store"

    def unavailable(url):
        response = client.get(url)
        assert response.status_code == 404
        assert response.headers["cache-control"] == "private, no-store"
        return response.json()

    missing = unavailable(f"{history}/0/photo")
    assert unavailable(f"{history}/{rows[1].id}/photo") == missing
    assert unavailable(f"/api/cards/{other.id}/trials/{rows[0].id}/photo") == missing
    (tmp_path / "legacy.webp").unlink()
    assert unavailable(legacy) == missing
    url = views[-1]["photo"]
    with monkeypatch.context() as patch:

        def fail(*args):
            raise PermissionError(key)

        patch.setattr(images, "_read_file", fail)
        failure = client.get(url)
        assert failure.status_code == 503
        assert failure.json() == {"detail": "unavailable"}
    for marker in (key, "legacy.webp", digest.hex()):
        assert marker not in str(views)
        assert marker not in caplog.text
    card.status = "pending"
    db.commit()
    assert unavailable(url) == missing
    login(client, db, card.author_id)
    assert unavailable(url) == missing


def test_photo_response_closes_on_all_exits():
    import asyncio
    import io

    import pytest

    from app.routers.cards import PhotoResponse
    from app.services.images import StorageError

    for mode in ("success", "cancel", "read_error"):
        events = []

        class File(io.BytesIO):
            def read(self, *args, mode=mode):
                if mode == "read_error":
                    raise OSError("private-gps")
                return super().read(*args)

        file = File(b"webp")

        async def receive():
            return {"type": "http.disconnect"}

        async def send(event, mode=mode, events=events):
            events.append(event["type"])
            if mode == "cancel":
                raise asyncio.CancelledError

        send_photo = PhotoResponse(file)(
            {"type": "http", "asgi": {"spec_version": "2.4"}}, receive, send
        )
        if mode == "success":
            asyncio.run(send_photo)
        else:
            with pytest.raises(
                asyncio.CancelledError if mode == "cancel" else StorageError
            ):
                asyncio.run(send_photo)
            assert events == ["http.response.start"]
        assert file.closed


def member(db, role="participant"):
    user = User(name=role, role=role)
    db.add(user)
    db.flush()
    return user.id


def new_card(author, **values):
    return Card(
        author_id=author,
        request_id=uuid4(),
        category="food",
        title="t",
        difference="d",
        steps="s",
        photo_key="food.webp",
        photo_equivalent=True,
        **values,
    )


def new_trial(card, user, **values):
    return Trial(
        card_id=card.id,
        user_id=user,
        request_id=uuid4(),
        note="n",
        outcome="mixed",
        **values,
    )


PEOPLE = ("author", "trier", "reviewer", "saver", "other")
# Who can open the detail, history and trial photo, then who can open the card photo.
ACCESS = {
    "pending": (set(), {"author", "reviewer"}),
    "rejected": (set(), {"author"}),
    "published": (set(PEOPLE), set(PEOPLE)),
    "archived": ({"author", "trier", "reviewer"}, {"author", "trier", "reviewer"}),
    "closed": (set(), set()),
}


@pytest.mark.parametrize("person", PEOPLE)
def test_card_access_by_status_and_person(client, db, monkeypatch, person):
    monkeypatch.setenv("CARD_PHOTO_DIR", str(Path(__file__).parent / "fixtures"))
    people = {
        name: member(db, "reviewer" if name == "reviewer" else "participant")
        for name in PEOPLE
    }
    now = datetime.now(UTC)
    card, foreign = (new_card(people["author"], published_at=now) for _ in range(2))
    foreign.status = "published"
    db.add_all([card, foreign])
    db.flush()
    trial, elsewhere = (
        new_trial(row, user, photo_key="life-hacks.webp", photo_equivalent=True)
        for row, user in ((card, people["trier"]), (foreign, people["other"]))
    )
    db.add_all([trial, elsewhere, Bookmark(user_id=people["saver"], card_id=card.id)])
    db.commit()
    url = f"/api/cards/{card.id}"
    private = [url, url + "/trials", f"{url}/trials/{trial.id}/photo"]

    def statuses(*paths):
        responses = [client.get(path) for path in paths]
        for response in responses:
            assert response.headers["cache-control"] == "private, no-store"
        return [response.status_code for response in responses]

    assert statuses(*private, url + "/photo") == [401] * 4
    login(client, db, people[person])
    for status, (readers, viewers) in ACCESS.items():
        card.status = status
        db.commit()
        expected = 200 if person in readers else 404
        assert statuses(*private) == [expected] * 3, status
        photo = 200 if person in viewers else 404
        assert statuses(url + "/photo") == [photo], status
        assert statuses(f"{url}/trials/{elsewhere.id}/photo") == [404], status
        if expected == 200:
            detail = client.get(url).json()
            assert detail["status"] == status
            assert detail["can_close"] is (person == "reviewer")

    # The detail response cannot represent a card that was never published.
    card.status, card.published_at = "archived", None
    db.commit()
    assert statuses(*private) == [404] * 3
    assert statuses(url + "/photo") == [200 if person == "author" else 404]


def test_my_cards_show_every_open_status_and_the_latest_reason(client, db):
    author, reviewer = login(client, db), member(db, "reviewer")
    now = datetime.now(UTC)
    cards = {
        "pending": new_card(author, status="pending", submission=2),
        "rejected": new_card(author, status="rejected", submission=2),
        "published": new_card(
            author, status="published", submission=2, published_at=now
        ),
        "archived": new_card(author, status="archived", published_at=now),
        "closed": new_card(author, status="closed", published_at=now),
        "legacy": new_card(author, status="rejected"),
    }
    db.add_all(cards.values())
    db.flush()

    def decide(name, submission, decision, reason=None):
        db.add(
            Review(
                card_id=cards[name].id,
                reviewer_id=reviewer,
                submission=submission,
                decision=decision,
                reason=reason,
            )
        )

    for name in ("pending", "rejected", "published"):
        decide(name, 1, "rejected", "first " + name)
    decide("rejected", 2, "rejected", "second")
    decide("published", 2, "approved")
    decide("closed", 1, "closed", "private closure")
    db.commit()

    response = client.get("/api/me/cards")
    assert "private closure" not in response.text
    rows = {row["id"]: row for row in response.json()["items"]}
    assert len(rows) == 5 and cards["closed"].id not in rows
    for name, status, submission, reason in (
        ("pending", "pending", 2, None),
        ("rejected", "rejected", 2, "second"),
        ("published", "published", 2, None),
        ("archived", "archived", 1, None),
        ("legacy", "rejected", 1, None),
    ):
        row = rows[cards[name].id]
        assert (row["status"], row["submission"], row["reason"]) == (
            status,
            submission,
            reason,
        )
