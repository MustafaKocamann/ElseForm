from datetime import UTC, datetime
from uuid import uuid4

import pytest
from seed import login
from test_archive import REASON, published
from test_cards import member
from test_images import picture
from test_resubmission import FORM
from test_reviews import APPROVE

from app.services import images
from app.services.cards import cursor_for

# Each one is outside the PostgreSQL integer column of every ID.
LARGE = [2**31, -(2**31) - 1, 2**63]
TRIAL = {"request_id": str(uuid4()), "outcome": "mixed", "note": "Good"}
PHOTO = {"photo": ("t.png", picture())}

ROUTES = {
    "detail": ("GET", "/api/cards/{id}", {}),
    "trial history": ("GET", "/api/cards/{id}/trials", {}),
    "card photo": ("GET", "/api/cards/{id}/photo", {}),
    "trial photo of a card": ("GET", "/api/cards/{id}/trials/1/photo", {}),
    "trial photo": ("GET", "/api/cards/1/trials/{id}/photo", {}),
    "save": ("PUT", "/api/me/bookmarks/{id}", {}),
    "unsave": ("DELETE", "/api/me/bookmarks/{id}", {}),
    "trial": ("POST", "/api/cards/{id}/trials", {"json": TRIAL}),
    "trial with photo": (
        "POST",
        "/api/cards/{id}/trials/with-photo",
        {"data": TRIAL | {"photo_equivalent": "true"}, "files": PHOTO},
    ),
    "resubmit": (
        "POST",
        "/api/cards/{id}/resubmit",
        {"files": {key: (None, value) for key, value in FORM.items()}},
    ),
    "decide": ("POST", "/api/cards/{id}/reviews", {"json": APPROVE}),
    "archive": ("POST", "/api/cards/{id}/archive", {}),
    "close": ("POST", "/api/cards/{id}/close", {"json": REASON}),
    "pilot view": ("PUT", "/api/me/pilot/views/{id}", {}),
}


@pytest.fixture
def reviewer(client, db, monkeypatch):
    monkeypatch.setattr(images, "store", lambda *args: pytest.fail("unexpected store"))
    login(client, db, member(db, role="reviewer"))
    return client


@pytest.mark.parametrize("large", LARGE)
@pytest.mark.parametrize("route", ROUTES)
def test_id_that_cannot_exist_is_missing(reviewer, route, large):
    method, path, options = ROUTES[route]
    response = reviewer.request(method, path.format(id=large), **options)
    assert response.status_code == 404


@pytest.mark.parametrize(
    "path",
    [
        "/api/cards",
        "/api/cards/{card}/trials",
        "/api/me/bookmarks",
        "/api/me/cards",
        "/api/reviews/pending",
    ],
)
def test_cursor_id_that_cannot_exist_is_refused(reviewer, db, path):
    path = path.format(card=published(db, member(db)).id)
    for large in LARGE:
        cursor = cursor_for(datetime.now(UTC), large)
        assert reviewer.get(path, params={"cursor": cursor}).status_code == 422


def test_access_is_checked_before_the_id(client, db):
    path = f"/api/cards/{2**31}/reviews"
    assert client.post(path, json=APPROVE).status_code == 401
    login(client, db, member(db))
    assert client.post(path, json=APPROVE).status_code == 403
