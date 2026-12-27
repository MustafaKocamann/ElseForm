from uuid import uuid4

import pytest
from pydantic import ValidationError
from seed import issue, login, seed_cards
from sqlalchemy import func, select

from app.main import VALIDATION_CODES
from app.models import Login, Review, Trial, User
from app.schemas import CloseInput, DecisionInput, ResubmissionInput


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


def test_trial_photo_validation_never_echoes_input(client, db, caplog):
    login(client, db)
    marker = uuid4().hex
    filename = uuid4().hex + ".webp"
    payload = uuid4().hex
    markers = (
        marker,
        filename,
        payload,
        client.headers["X-CSRF-Token"],
        *client.cookies.values(),
    )
    fields = {
        "outcome": "mixed",
        "request_id": str(uuid4()),
        "note": marker,
        "photo_equivalent": "true",
    }
    files = {"photo": (filename, payload.encode(), "image/webp")}
    url = "/api/cards/1/trials/with-photo"
    for changes, expected in [
        ({}, {"photo": "invalid"}),
        ({"photo_equivalent": marker}, {"photo_equivalent": "invalid"}),
        ({"photo_equivalent": "false"}, {"photo_alt": "required"}),
        ({"photo_alt": marker.ljust(351)}, {"photo": "invalid"}),
        ({"photo_alt": marker.ljust(351, "a")}, {"photo_alt": "too_long"}),
        ({"photo_alt": marker + "\0"}, {"photo_alt": "invalid"}),
        ({"note": marker.ljust(501, "a")}, {"note": "too_long"}),
        ({"outcome": marker}, {"outcome": "invalid"}),
        ({"request_id": marker + "!"}, {"request_id": "invalid"}),
        ({"photo_key": marker}, {"request": "invalid"}),
    ]:
        check_error(
            client.post(url, data=fields | changes, files=files), expected, *markers
        )
    check_error(
        client.post(
            url,
            content=payload,
            headers={"Content-Type": "multipart/form-data; boundary=" + marker},
        ),
        {"request": "invalid"},
        *markers,
    )
    check_error(
        client.post(f"/api/cards/{marker}/trials/with-photo", data=fields, files=files),
        {"card_id": "invalid"},
        *markers,
    )
    check_error(
        client.get(f"/api/cards/{marker}/trials/1/photo"),
        {"card_id": "invalid"},
        *markers,
    )
    check_error(
        client.get(f"/api/cards/1/trials/{marker}/photo"),
        {"request": "invalid"},
        *markers,
    )
    assert count(db, Trial) == 0
    for secret in markers[1:]:
        assert secret not in caplog.text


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


def test_trial_openapi(client):
    schema = client.get("/openapi.json").json()
    paths = schema["paths"]
    base = "/api/cards/{card_id}/trials"
    plain = paths[base]["post"]
    upload = paths[base + "/with-photo"]["post"]
    read = paths[base + "/{trial_id}/photo"]["get"]
    for operation in (plain, upload, read):
        required = {
            (p["in"], p["name"]) for p in operation["parameters"] if p["required"]
        }
        assert {("cookie", "elseform"), ("path", "card_id")} <= required
        responses = operation["responses"]
        assert responses["422"]["content"]["application/json"]["schema"] == {
            "$ref": "#/components/schemas/ValidationResponse"
        }
        if operation is read:
            assert ("path", "trial_id") in required
            assert set(responses) == {"200", "401", "404", "422", "503"}
            assert set(responses["200"]["content"]) == {"image/webp"}
            continue
        assert {("header", "Origin"), ("header", "X-CSRF-Token")} <= required
        assert operation["requestBody"]["required"]
        statuses = {"200", "401", "403", "404", "409", "422", "503"}
        if operation is upload:
            statuses.add("413")
            assert "Retry-After" in responses["503"]["headers"]
        assert set(responses) == statuses
        assert responses["200"]["content"]["application/json"]["schema"] == {
            "$ref": "#/components/schemas/TrialView"
        }
    body = plain["requestBody"]["content"]
    assert set(body) == {"application/json"}
    assert body["application/json"]["schema"] == {
        "$ref": "#/components/schemas/TrialInput"
    }
    models = schema["components"]["schemas"]
    fields = {"note", "outcome", "request_id"}
    assert set(models["TrialInput"]["properties"]) == fields
    assert set(models["TrialInput"]["required"]) == fields
    view = models["TrialView"]["properties"]
    for name, kind in (
        ("photo", "string"),
        ("photo_alt", "string"),
        ("photo_equivalent", "boolean"),
    ):
        assert {t["type"] for t in view[name]["anyOf"]} == {kind, "null"}
    assert not {"photo_sha256", "photo_key"} & view.keys()
    content = upload["requestBody"]["content"]
    assert set(content) == {"multipart/form-data"}
    form = content["multipart/form-data"]["schema"]
    assert set(form["required"]) == fields | {"photo", "photo_equivalent"}
    assert set(form["properties"]) == set(form["required"]) | {"photo_alt"}
    assert form["properties"]["photo"]["format"] == "binary"
    assert set(form["properties"]["photo_equivalent"]["enum"]) == {"true", "false"}
    assert form["if"]["properties"]["photo_equivalent"]["const"] == "false"
    assert form["then"]["required"] == ["photo_alt"]
    assert form["then"]["properties"]["photo_alt"]["pattern"] == r"\S"
    card = paths["/api/cards"]["post"]["requestBody"]["content"]["multipart/form-data"][
        "schema"
    ]
    assert set(card["required"]) & set(form["required"]) == {
        "photo",
        "photo_equivalent",
        "request_id",
    }


@pytest.mark.parametrize(
    ("model", "body", "expected"),
    [
        (DecisionInput, {"decision": "rejected"}, "required"),
        (DecisionInput, {"decision": "rejected", "reason": None}, "required"),
        (DecisionInput, {"decision": "rejected", "reason": " "}, "too_short"),
        (DecisionInput, {"decision": "rejected", "reason": "a" * 501}, "too_long"),
        (DecisionInput, {"decision": "rejected", "reason": "a\0"}, "invalid"),
        (DecisionInput, {"decision": "approved", "reason": "a"}, "invalid"),
        (DecisionInput, {"decision": "approved", "reason": " "}, "invalid"),
        (CloseInput, {}, "required"),
        (CloseInput, {"reason": " "}, "too_short"),
        (CloseInput, {"reason": "a" * 501}, "too_long"),
        (CloseInput, {"reason": "a\0"}, "invalid"),
    ],
)
def test_reason_errors_carry_the_location_of_the_reason(model, body, expected):
    if model is DecisionInput:
        body = {"submission": 1} | body
    with pytest.raises(ValidationError) as failure:
        model.model_validate(body)
    (error,) = failure.value.errors()
    assert error["loc"] == ("reason",)
    assert VALIDATION_CODES.get(error["type"], "invalid") == expected


def test_review_inputs_accept_the_reason_limits():
    for size in (1, 500):
        reason = "a" * size
        assert CloseInput(reason=f" {reason} ").reason == reason
        assert (
            DecisionInput(submission=1, decision="rejected", reason=reason).reason
            == reason
        )
    assert DecisionInput(submission=1, decision="approved").reason is None


def test_resubmission_replaces_the_request_id_with_the_submission():
    assert "request_id" not in ResubmissionInput.model_fields
    for submission in (0, 2**31):
        with pytest.raises(ValidationError) as failure:
            ResubmissionInput.model_validate(
                {
                    "submission": submission,
                    "category": "food",
                    "title": "a",
                    "difference": "b",
                    "steps": "c",
                    "photo_equivalent": True,
                }
            )
        (error,) = failure.value.errors()
        assert error["loc"] == ("submission",)


def test_review_routes_never_echo_input(client, db, caplog):
    user = User(name="İnceleyen", role="reviewer")
    db.add(user)
    db.flush()
    login(client, db, user.id)
    marker = uuid4().hex
    markers = (marker, client.headers["X-CSRF-Token"], *client.cookies.values())
    decision = {"submission": 1, "decision": "rejected", "reason": marker}
    long_reason = marker.ljust(501, "a")
    for path, valid, cases in (
        (
            "reviews",
            decision,
            [
                ({"reason": None}, {"reason": "required"}),
                ({"reason": " "}, {"reason": "too_short"}),
                ({"reason": long_reason}, {"reason": "too_long"}),
                ({"reason": marker + "\0"}, {"reason": "invalid"}),
                ({"decision": "approved"}, {"reason": "invalid"}),
                ({"decision": "closed"}, {"decision": "invalid"}),
                ({"decision": marker}, {"decision": "invalid"}),
                ({"submission": 0}, {"submission": "invalid"}),
                ({"submission": marker}, {"submission": "invalid"}),
                ({marker: marker}, {"request": "invalid"}),
            ],
        ),
        (
            "close",
            {"reason": marker},
            [
                ({"reason": " "}, {"reason": "too_short"}),
                ({"reason": long_reason}, {"reason": "too_long"}),
                ({"reason": marker + "\0"}, {"reason": "invalid"}),
                ({marker: marker}, {"request": "invalid"}),
            ],
        ),
    ):
        url = f"/api/cards/1/{path}"
        for change, expected in cases:
            check_error(client.post(url, json=valid | change), expected, *markers)
        for field in valid:
            body = {key: value for key, value in valid.items() if key != field}
            check_error(client.post(url, json=body), {field: "required"}, *markers)
        malformed = client.post(
            url,
            content='{"reason":"' + marker,
            headers={"Content-Type": "application/json"},
        )
        check_error(malformed, {"request": "invalid"}, *markers)
        check_error(
            client.post(f"/api/cards/{marker}/{path}", json=valid),
            {"card_id": "invalid"},
            *markers,
        )
    check_error(
        client.post(f"/api/cards/{marker}/archive"), {"card_id": "invalid"}, *markers
    )
    assert count(db, Review) == 0
    for secret in markers:
        assert secret not in caplog.text


def test_review_openapi(client):
    schema = client.get("/openapi.json").json()
    for path, method, model, statuses, body in (
        ("reviews/pending", "get", "Page_PendingCard_", {"401", "403", "422"}, None),
        (
            "cards/{card_id}/reviews",
            "post",
            "ReviewView",
            {"401", "403", "404", "409", "422", "503"},
            "DecisionInput",
        ),
        (
            "cards/{card_id}/archive",
            "post",
            "AuthorCard",
            {"401", "403", "404", "409", "422", "503"},
            None,
        ),
        (
            "cards/{card_id}/close",
            "post",
            "ReviewView",
            {"401", "403", "404", "409", "422", "503"},
            "CloseInput",
        ),
    ):
        operation = schema["paths"]["/api/" + path][method]
        responses = operation["responses"]
        assert set(responses) == statuses | {"200"}
        ref = "#/components/schemas/"
        assert responses["200"]["content"]["application/json"]["schema"] == {
            "$ref": ref + model
        }
        required = {
            (p["in"], p["name"]) for p in operation["parameters"] if p["required"]
        }
        expected = {("cookie", "elseform")}
        if method == "post":
            expected |= {
                ("header", "Origin"),
                ("header", "X-CSRF-Token"),
                ("path", "card_id"),
            }
            assert responses["422"]["content"]["application/json"]["schema"] == {
                "$ref": ref + "ValidationResponse"
            }
        assert required == expected
        if body:
            assert operation["requestBody"]["required"]
            assert operation["requestBody"]["content"]["application/json"][
                "schema"
            ] == {"$ref": ref + body}
            assert (
                schema["components"]["schemas"][body]["additionalProperties"] is False
            )
        else:
            assert "requestBody" not in operation


def test_resubmission_never_echoes_input(client, db, caplog):
    login(client, db)
    marker, filename, payload = (uuid4().hex for _ in range(3))
    markers = (
        marker,
        filename,
        payload,
        client.headers["X-CSRF-Token"],
        *client.cookies.values(),
    )
    form = {
        "submission": "1",
        "category": "food",
        "title": marker,
        "difference": marker,
        "steps": marker,
        "photo_equivalent": "true",
    }
    files = {"photo": (filename, payload.encode(), "image/webp")}
    url = "/api/cards/1/resubmit"
    for changes, expected in (
        ({}, {"photo": "invalid"}),
        ({"title": marker.ljust(81, "a")}, {"title": "too_long"}),
        ({"submission": marker}, {"submission": "invalid"}),
        ({"photo_equivalent": marker}, {"photo_equivalent": "invalid"}),
        ({"photo_equivalent": "false"}, {"photo_alt": "required"}),
        ({marker: marker}, {"request": "invalid"}),
    ):
        check_error(
            client.post(url, data=form | changes, files=files), expected, *markers
        )
    check_error(client.post(url, json=form), {"request": "invalid"}, *markers)
    check_error(
        client.post(f"/api/cards/{marker}/resubmit", data=form, files=files),
        {"card_id": "invalid"},
        *markers,
    )
    for secret in markers:
        assert secret not in caplog.text


def test_resubmission_openapi(client):
    schema = client.get("/openapi.json").json()["paths"]
    operation = schema["/api/cards/{card_id}/resubmit"]["post"]
    create = schema["/api/cards"]["post"]
    body, original = (
        item["requestBody"]["content"]["multipart/form-data"]["schema"]
        for item in (operation, create)
    )
    # Only the identity of the request and the optional photo differ.
    assert set(body["required"]) == set(original["required"]) - {
        "photo",
        "request_id",
    } | {"submission"}
    assert set(body["properties"]) == set(original["properties"]) - {"request_id"} | {
        "submission"
    }
    assert body["properties"]["photo"]["format"] == "binary"
    assert body["then"]["required"] == ["photo_alt"]
    required = {(p["in"], p["name"]) for p in operation["parameters"] if p["required"]}
    assert required == {
        ("cookie", "elseform"),
        ("header", "Origin"),
        ("header", "X-CSRF-Token"),
        ("path", "card_id"),
    }
    responses = operation["responses"]
    assert set(responses) == set(create["responses"]) - {"201"}
    for status, model in (("200", "AuthorCard"), ("422", "ValidationResponse")):
        assert responses[status]["content"]["application/json"]["schema"] == {
            "$ref": "#/components/schemas/" + model
        }
