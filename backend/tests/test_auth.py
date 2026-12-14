from datetime import UTC, datetime, timedelta
from hashlib import sha256
from secrets import token_urlsafe

from app.models import Invite


def issue(db, user_id=None, days=1):
    token = token_urlsafe()
    db.add(
        Invite(
            digest=sha256(token.encode()).hexdigest(),
            expires_at=datetime.now(UTC) + timedelta(days=days),
            user_id=user_id,
        )
    )
    db.commit()
    return token


def test_explicit_acceptance_is_single_use_and_new_invite_reopens_account(client, db):
    url = "/api/invites/accept"
    payload = {"token": issue(db), "name": " Ece "}
    assert client.get(url).status_code == 405
    assert (
        client.post(
            url, json=payload, headers={"origin": "https://wrong.invalid"}
        ).status_code
        == 403
    )
    response = client.post(url, json=payload)
    assert response.status_code == 200
    assert "HttpOnly" in response.headers["set-cookie"]
    assert "samesite=strict" in response.headers["set-cookie"].lower()
    first = response.json()
    assert first["name"] == "Ece"
    assert "no-store" in response.headers["cache-control"]
    assert client.post(url, json=payload).status_code == 410
    assert (
        client.post(url, json={"token": issue(db, days=-1), "name": "Can"}).status_code
        == 410
    )
    client.cookies.clear()
    second = client.post(url, json={"token": issue(db, first["id"])}).json()
    assert second["id"] == first["id"]
    assert second["name"] == "Ece"
    assert first["csrf"] != second["csrf"]
