from pathlib import Path
from uuid import uuid4

from seed import login, seed_cards

from app.models import Card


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
    from sqlalchemy import select

    from app.services import images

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

    import hashlib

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
