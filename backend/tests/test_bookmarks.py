from seed import login, seed_cards

from app.models import Card


def test_bookmarks_belong_to_the_session_and_writes_require_csrf(client, db):
    seed_cards(db)
    owner = login(client, db)
    cards = client.get("/api/cards").json()["items"]
    key = cards[0]["id"]
    url = "/api/me/bookmarks"
    target = f"{url}/{key}"
    csrf = client.headers.pop("x-csrf-token")
    assert client.put(target).status_code == 403
    client.headers["x-csrf-token"] = csrf
    assert (
        client.put(target, headers={"origin": "http://other.invalid"}).status_code
        == 403
    )
    for _ in range(2):
        assert client.put(target).json() == {"is_saved": True}
    assert len(client.get(url).json()["items"]) == 1
    assert client.get(f"/api/cards/{key}").json()["is_saved"]
    assert [c["id"] for c in client.get("/api/cards").json()["items"]] == [
        c["id"] for c in cards
    ]
    login(client, db)
    assert client.get(url, params={"user_id": owner}).json()["items"] == []
    assert not client.get(f"/api/cards/{key}").json()["is_saved"]
    login(client, db, owner)
    assert client.get(url).json()["items"][0]["id"] == key
    for _ in range(2):
        assert client.delete(target).json() == {"is_saved": False}
    assert client.get(url).json()["items"] == []
    db.get_one(Card, key).status = "archived"
    db.commit()
    assert client.put(target).status_code == 404
