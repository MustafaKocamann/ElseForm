from contextlib import ExitStack, contextmanager
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from seed import in_order, login
from sqlalchemy import select
from test_cards import PEOPLE, member, new_trial
from test_reviews import APPROVE, REJECT, add_card, saved

from app.main import app
from app.models import Bookmark, Trial

REASON = {"reason": "Yangın riski"}


@contextmanager
def signed_in(db, user):
    with TestClient(app, headers={"origin": "http://testserver"}) as browser:
        login(browser, db, user)
        yield browser


def published(db, author, **values):
    return add_card(
        db,
        author,
        **{"status": "published", "published_at": datetime.now(UTC)} | values,
    )


def archive(client, card):
    return client.post(f"/api/cards/{card.id}/archive")


def close(client, card, body=REASON):
    return client.post(f"/api/cards/{card.id}/close", json=body)


def test_author_archives_once_and_keeps_the_history(client, db):
    author, trier = member(db), member(db)
    card = published(db, author)
    db.add_all([new_trial(card, trier), Bookmark(user_id=trier, card_id=card.id)])
    db.commit()
    assert archive(client, card).status_code == 401
    # Neither a reader nor a reviewer can archive someone else's card.
    for user in (trier, member(db, "reviewer")):
        login(client, db, user)
        assert archive(client, card).status_code == 404
    login(client, db, author)
    token = client.headers.pop("x-csrf-token")
    assert archive(client, card).status_code == 403
    client.headers["x-csrf-token"] = token
    before = card.published_at

    response = archive(client, card)
    assert response.status_code == 200
    assert response.json()["status"] == "archived"
    db.expire_all()
    stamp = card.archived_at
    assert stamp is not None and card.published_at == before
    assert archive(client, card).json() == response.json()
    db.expire_all()
    assert card.archived_at == stamp
    assert client.get("/api/me/cards").json()["items"] == [response.json()]
    assert client.get("/api/cards").json()["items"] == []

    login(client, db, trier)
    assert client.get("/api/me/bookmarks").json()["items"] == []
    url = f"/api/cards/{card.id}"
    assert len(client.get(url).json()["trials"]["items"]) == 1
    assert client.put(f"/api/me/bookmarks/{card.id}").status_code == 404
    trial = {"request_id": str(uuid4()), "outcome": "mixed", "note": "n"}
    assert client.post(url + "/trials", json=trial).status_code == 404
    assert len(db.scalars(select(Trial)).all()) == 1


@pytest.mark.parametrize("status", ["pending", "rejected"])
def test_unpublished_card_cannot_be_archived_or_closed(client, db, status):
    reviewer = member(db, "reviewer")
    card = add_card(db, reviewer, status=status)
    login(client, db, reviewer)
    assert archive(client, card).status_code == 409
    assert close(client, card).status_code == 409
    assert saved(db, card) == (status, [])
    assert card.archived_at is None


@pytest.mark.parametrize("status", ["published", "archived"])
def test_reviewer_closes_a_card_and_repeats_return_the_first_closure(
    client, db, status
):
    author, first, second = member(db), member(db, "reviewer"), member(db, "reviewer")
    stamp = datetime.now(UTC)
    card = published(
        db,
        author,
        status=status,
        submission=2,
        archived_at=stamp if status == "archived" else None,
    )
    assert close(client, card).status_code == 401
    login(client, db, author)
    assert close(client, card).status_code == 403
    login(client, db, first)
    assert client.post("/api/cards/999/close", json=REASON).status_code == 404
    response = close(client, card, {"reason": "  Yangın riski\n"})
    assert response.status_code == 200
    view = response.json()
    assert (view["card_id"], view["submission"], view["decision"], view["reason"]) == (
        card.id,
        2,
        "closed",
        "Yangın riski",
    )
    login(client, db, second)
    repeat = close(client, card, {"reason": "Başka"})
    assert repeat.status_code == 200 and repeat.json() == view
    assert saved(db, card) == ("closed", [(2, "closed", "Yangın riski")])
    assert card.archived_at == (stamp if status == "archived" else None)

    login(client, db, author)
    response = archive(client, card)
    assert response.status_code == 404
    assert response.json() == client.post("/api/cards/999/archive").json()
    assert client.get(f"/api/cards/{card.id}").status_code == 404
    assert client.get("/api/me/cards").json()["items"] == []


def test_reviewer_can_close_their_own_card(client, db):
    reviewer = member(db, "reviewer")
    card = published(db, reviewer)
    login(client, db, reviewer)
    assert close(client, card).status_code == 200
    assert saved(db, card)[0] == "closed"


@pytest.mark.parametrize("approve_first", [True, False])
def test_simultaneous_decisions_leave_exactly_one(db, approve_first):
    card = add_card(db, member(db))
    url = f"/api/cards/{card.id}/reviews"
    with ExitStack() as stack:
        first, second = (
            stack.enter_context(signed_in(db, member(db, "reviewer"))) for _ in range(2)
        )
        bodies = [APPROVE, REJECT] if approve_first else [REJECT, APPROVE]
        results = in_order(
            db,
            card.id,
            lambda: first.post(url, json=bodies[0]),
            lambda: second.post(url, json=bodies[1]),
        )
    assert [response.status_code for response in results] == [200, 409]
    status, reviews = saved(db, card)
    assert status == ("published" if approve_first else "rejected")
    assert [row[1] for row in reviews] == [bodies[0]["decision"]]
    assert (card.published_at is not None) is approve_first


@pytest.mark.parametrize("archive_first", [True, False])
def test_archive_and_bookmark_keep_their_order(db, archive_first):
    author, reader = member(db), member(db)
    card = published(db, author)
    with signed_in(db, author) as owner, signed_in(db, reader) as other:
        requests = [
            lambda: archive(owner, card),
            lambda: other.put(f"/api/me/bookmarks/{card.id}"),
        ]
        results = in_order(
            db, card.id, *(requests if archive_first else reversed(requests))
        )
    expected = [200, 404] if archive_first else [200, 200]
    assert [response.status_code for response in results] == expected
    assert saved(db, card)[0] == "archived"
    assert len(db.scalars(select(Bookmark)).all()) == int(not archive_first)


@pytest.mark.parametrize("close_first", [True, False])
def test_close_wins_over_a_simultaneous_archive(db, close_first):
    author = member(db)
    card = published(db, author)
    with (
        signed_in(db, author) as owner,
        signed_in(db, member(db, "reviewer")) as reviewer,
    ):
        requests = [lambda: close(reviewer, card), lambda: archive(owner, card)]
        results = in_order(
            db, card.id, *(requests if close_first else reversed(requests))
        )
    expected = [200, 404] if close_first else [200, 200]
    assert [response.status_code for response in results] == expected
    assert saved(db, card) == ("closed", [(1, "closed", REASON["reason"])])
    assert (card.archived_at is None) is close_first


def test_parallel_bookmarks_create_one_relation(client, db):
    reader = member(db)
    card = published(db, member(db))
    login(client, db, reader)

    def save():
        return client.put(f"/api/me/bookmarks/{card.id}")

    results = in_order(db, card.id, save, save, save)
    assert [response.json() for response in results] == [{"is_saved": True}] * 3
    assert [row.user_id for row in db.scalars(select(Bookmark))] == [reader]


@pytest.mark.parametrize("archive_first", [True, False])
def test_archive_and_trial_keep_their_order(db, archive_first):
    author, trier = member(db), member(db)
    card = published(db, author)
    url = f"/api/cards/{card.id}/trials"
    body = {"request_id": str(uuid4()), "outcome": "mixed", "note": "n"}
    with signed_in(db, author) as owner, signed_in(db, trier) as other:
        requests = [lambda: archive(owner, card), lambda: other.post(url, json=body)]
        results = in_order(
            db, card.id, *(requests if archive_first else reversed(requests))
        )
        expected = [200, 404] if archive_first else [200, 200]
        assert [response.status_code for response in results] == expected
        # The first response may be lost, so the person sends the same trial again.
        repeat = other.post(url, json=body)
        if archive_first:
            assert repeat.status_code == 404
        else:
            assert repeat.status_code == 200 and repeat.json() == results[0].json()
            assert other.get(url).json()["items"] == [repeat.json()]
    assert saved(db, card)[0] == "archived"
    assert len(db.scalars(select(Trial)).all()) == int(not archive_first)


@pytest.mark.parametrize("archived", [False, True])
def test_closure_hides_addresses_that_worked_before(client, db, monkeypatch, archived):
    monkeypatch.setenv("CARD_PHOTO_DIR", str(Path(__file__).parent / "fixtures"))
    people = {
        name: member(db, "reviewer" if name == "reviewer" else "participant")
        for name in PEOPLE
    }
    card = published(db, people["author"])
    trial = new_trial(
        card, people["trier"], photo_key="life-hacks.webp", photo_equivalent=True
    )
    db.add_all([trial, Bookmark(user_id=people["saver"], card_id=card.id)])
    db.commit()
    url = f"/api/cards/{card.id}"
    urls = [
        url,
        url + "/photo",
        url + "/trials",
        f"{url}/trials/{trial.id}/photo",
    ]
    with ExitStack() as stack:
        browsers = {
            name: stack.enter_context(signed_in(db, user))
            for name, user in people.items()
        }
        for browser in browsers.values():
            assert [browser.get(path).status_code for path in urls] == [200] * 4
        if archived:
            assert archive(browsers["author"], card).status_code == 200
        assert close(browsers["reviewer"], card).status_code == 200
        for name, browser in browsers.items():
            assert [browser.get(path).status_code for path in urls] == [404] * 4, name
            for listing in ("/api/cards", "/api/me/cards", "/api/me/bookmarks"):
                assert browser.get(listing).json()["items"] == [], name
        body = {"request_id": str(trial.request_id), "outcome": "mixed", "note": "n"}
        assert browsers["trier"].post(url + "/trials", json=body).status_code == 404
