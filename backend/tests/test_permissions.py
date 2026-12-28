"""Checks every route against every kind of caller.

A new route fails the first test until someone decides who may call it.
Access by card status and person is covered in test_cards.py.
"""

from datetime import UTC, datetime, timedelta

import pytest
from seed import issue, login
from sqlalchemy import update
from test_cards import member

from app.auth import COOKIE
from app.main import app
from app.models import Login

PUBLIC = {
    ("GET", "/api/health"),
    ("POST", "/api/invites/accept"),
}
SIGNED_IN = {
    ("GET", "/api/cards"),
    ("POST", "/api/cards"),
    ("GET", "/api/cards/{card_id}"),
    ("GET", "/api/cards/{card_id}/photo"),
    ("GET", "/api/cards/{card_id}/trials"),
    ("POST", "/api/cards/{card_id}/trials"),
    ("POST", "/api/cards/{card_id}/trials/with-photo"),
    ("GET", "/api/cards/{card_id}/trials/{trial_id}/photo"),
    ("POST", "/api/cards/{card_id}/resubmit"),
    ("POST", "/api/cards/{card_id}/archive"),
    ("GET", "/api/me/cards"),
    ("GET", "/api/me/bookmarks"),
    ("PUT", "/api/me/bookmarks/{card_id}"),
    ("DELETE", "/api/me/bookmarks/{card_id}"),
    ("PUT", "/api/me/pilot/views/{card_id}"),
}
REVIEWER = {
    ("GET", "/api/reviews/pending"),
    ("POST", "/api/cards/{card_id}/reviews"),
    ("POST", "/api/cards/{card_id}/close"),
}
PRIVATE = sorted(SIGNED_IN | REVIEWER)
WRITES = [route for route in PRIVATE if route[0] != "GET"]


def statuses(client, routes, **options):
    """Access is decided before the body and the card, so neither is needed."""
    return {
        (method, path): client.request(
            method, path.format(card_id=999, trial_id=999), **options
        ).status_code
        for method, path in routes
    }


def all_refused(client, routes, status, **options):
    assert statuses(client, routes, **options) == dict.fromkeys(routes, status)


def test_every_route_has_a_decided_audience():
    routes = {
        (method.upper(), path)
        for path, operations in app.openapi()["paths"].items()
        for method in operations
    }
    assert routes == PUBLIC | SIGNED_IN | REVIEWER


def test_private_routes_need_a_current_session(client, db):
    all_refused(client, PRIVATE, 401)
    client.cookies.set(COOKIE, "forged")
    all_refused(client, PRIVATE, 401)
    client.cookies.clear()

    login(client, db)
    assert 401 not in statuses(client, PRIVATE).values()
    db.execute(update(Login).values(expires_at=datetime.now(UTC) - timedelta(days=1)))
    db.commit()
    all_refused(client, PRIVATE, 401)


@pytest.mark.parametrize("role", ["participant", "reviewer"])
def test_only_reviewers_reach_the_review_routes(client, db, role):
    login(client, db, member(db, role))
    refused = {
        route
        for route, status in statuses(client, PRIVATE).items()
        if status in (401, 403)
    }
    assert refused == (REVIEWER if role == "participant" else set())


def test_writes_need_the_origin_and_the_token_of_the_same_session(client, db):
    login(client, db, member(db, "reviewer"))
    other = client.headers["X-CSRF-Token"]
    login(client, db, member(db, "reviewer"))

    all_refused(client, WRITES, 403, headers={"origin": "https://example.com"})
    all_refused(client, WRITES, 403, headers={"origin": ""})
    all_refused(client, PRIVATE, 401, headers={"X-CSRF-Token": other})
    del client.headers["X-CSRF-Token"]
    all_refused(client, WRITES, 403)


@pytest.mark.parametrize("scheme", ["http", "https"])
def test_only_https_deployments_mark_the_cookie_secure(client, db, monkeypatch, scheme):
    monkeypatch.setenv("WEB_ORIGIN", f"{scheme}://pilot.example")
    response = client.post(
        "/api/invites/accept",
        json={"token": issue(db), "name": "Aslı"},
        headers={"origin": f"{scheme}://pilot.example"},
    )
    assert response.status_code == 200
    attributes = response.headers["set-cookie"].lower().split("; ")
    assert ("secure" in attributes) == (scheme == "https")
    assert {"httponly", "samesite=strict"} <= set(attributes)
