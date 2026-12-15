from fastapi.testclient import TestClient
from seed import issue

from app.main import app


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


def test_only_successful_account_switch_revokes_previous_cookie(client, db):
    accept = "/api/invites/accept"
    private = "/api/me/bookmarks"
    payload = {"token": issue(db), "name": "Ece"}
    first = client.post(accept, json=payload).json()
    with TestClient(app, cookies=client.cookies) as previous:
        assert previous.get(private).status_code == 200

        for rejected in (payload, {"token": issue(db, days=-1), "name": "Can"}):
            assert client.post(accept, json=rejected).status_code == 410
            assert client.cookies == previous.cookies
            assert client.get(private).headers["x-csrf-token"] == first["csrf"]

        second = client.post(accept, json={"token": issue(db), "name": "Can"}).json()
        assert second["id"] != first["id"]
        assert second["csrf"] != first["csrf"]
        assert client.get(private).headers["x-csrf-token"] == second["csrf"]
        assert previous.get(private).status_code == 401
