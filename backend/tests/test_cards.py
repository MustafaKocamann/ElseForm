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
