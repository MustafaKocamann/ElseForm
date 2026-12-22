from uuid import uuid4

from seed import issue, login, seed_cards
from sqlalchemy import func, select

from app.models import Login, Trial, User


def check_error(response, expected, *markers):
    assert response.status_code == 422
    assert response.headers["cache-control"] == "private, no-store"
    data = response.json()
    leaked = any(m in response.text or m in str(data) for m in markers)
    assert not leaked
    assert list(data) == ["detail"]
    assert sorted(data["detail"], key=lambda x: x["field"]) == [
        {"field": field, "code": code} for field, code in sorted(expected.items())
    ]


def count(db, model):
    return db.scalar(select(func.count()).select_from(model))


def test_trial_validation_never_echoes_input(client, db):
    seed_cards(db)
    login(client, db)
    card = client.get("/api/cards").json()["items"][0]["id"]
    url = f"/api/cards/{card}/trials"
    marker = uuid4().hex
    body = {"outcome": "mixed", "request_id": str(uuid4()), "note": marker}
    before = count(db, Trial)
    long_note = marker.ljust(501, "a")
    for changes, expected in [
        ({"note": long_note}, {"note": "too_long"}),
        ({"note": "  "}, {"note": "too_short"}),
        ({"outcome": marker}, {"outcome": "invalid"}),
        ({"request_id": "bad" + marker}, {"request_id": "invalid"}),
        ({marker: marker}, {"request": "invalid"}),
        (
            {"note": long_note, marker: marker},
            {"note": "too_long", "request": "invalid"},
        ),
    ]:
        check_error(client.post(url, json=body | changes), expected, marker)
    check_error(
        client.post(url, json={"note": marker, "outcome": "mixed"}),
        {"request_id": "required"},
        marker,
    )
    malformed = client.post(
        url, content='{"note":"' + marker, headers={"Content-Type": "application/json"}
    )
    check_error(malformed, {"request": "invalid"}, marker)
    check_error(
        client.post(f"/api/cards/{marker}/trials", json=body),
        {"card_id": "invalid"},
        marker,
    )
    assert count(db, Trial) == before
    for size in (1, 500):
        valid = body | {"note": "a" * size, "request_id": str(uuid4())}
        assert client.post(url, json=valid).status_code == 200
    assert count(db, Trial) == before + 2


def test_invalid_invite_body_keeps_invitation_unused(client, db):
    url = "/api/invites/accept"
    token = issue(db)
    name = uuid4().hex
    body = {"token": token, "name": name}
    check_error(
        client.post(url, json=body | {name: True}), {"request": "invalid"}, token, name
    )
    check_error(client.post(url, json={"name": name}), {"token": "required"}, name)
    for extra in ({}, {"name": ""}, {"name": "  "}, {"name": name + "\0"}):
        response = client.post(url, json={"token": token} | extra)
        assert response.status_code == 422
        assert isinstance(response.json()["detail"], str)
        leaked = token in response.text or name in response.text
        assert not leaked
        assert response.json() == {"detail": "Unprocessable Content"}
    assert count(db, User) == count(db, Login) == 0
    accepted = client.post(url, json=body)
    assert accepted.status_code == 200
    assert client.post(url, json=body).status_code == 410
    linked = issue(db, accepted.json()["id"])
    assert client.post(url, json={"token": linked}).status_code == 200


def test_openapi_validation_contract(client):
    schema = client.get("/openapi.json").json()

    def error(path):
        return schema["paths"][path]["post"]["responses"]["422"]["content"][
            "application/json"
        ]["schema"]

    ref = {"$ref": "#/components/schemas/ValidationResponse"}
    assert error("/api/cards/{card_id}/trials") == ref
    variants = error("/api/invites/accept")["anyOf"]
    assert ref in variants
    assert {"$ref": "#/components/schemas/InviteNameError"} in variants
    models = schema["components"]["schemas"]
    assert models["ValidationResponse"]["additionalProperties"] is False
    assert set(models["FieldIssue"]["properties"]) == {"field", "code"}
    assert models["FieldIssue"]["additionalProperties"] is False


def test_card_openapi(client):
    schema = client.get("/openapi.json").json()
    post = schema["paths"]["/api/cards"]["post"]
    assert {p["name"] for p in post["parameters"] if p["required"]} == {
        "Origin",
        "X-CSRF-Token",
        "elseform",
    }
    body = post["requestBody"]["content"]["multipart/form-data"]["schema"]
    assert set(body["required"]) == {
        "photo",
        "title",
        "difference",
        "steps",
        "request_id",
        "category",
        "photo_equivalent",
    }
    assert body["properties"]["photo"]["format"] == "binary"
    assert body["then"]["required"] == ["photo_alt"]
    responses = post["responses"]
    assert set(responses) == {
        "200",
        "201",
        "401",
        "403",
        "404",
        "409",
        "413",
        "422",
        "503",
    }
    assert "Retry-After" in responses["503"]["headers"]
    for status, model in (
        ("201", "AuthorCard"),
        ("200", "AuthorCard"),
        ("422", "ValidationResponse"),
    ):
        assert (
            responses[status]["content"]["application/json"]["schema"]["$ref"]
            == "#/components/schemas/" + model
        )
