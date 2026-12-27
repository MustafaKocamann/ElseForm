import subprocess
import sys

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from seed import login, seed_cards
from sqlalchemy import select

from app.auth import Reviewer
from app.main import lifespan
from app.models import Invite, User
from app.reviewers import main


def test_commands_list_grant_and_revoke_roles(db, capsys):
    db.add_all([User(name="Aslı"), User(name="Ece\n9\treviewer")])
    db.commit()
    first, second = db.scalars(select(User).order_by(User.id)).all()

    main(["grant", str(second.id)])
    capsys.readouterr()
    main(["list"])
    # A name cannot forge another row in the operator's terminal.
    assert capsys.readouterr().out.splitlines() == [
        f"{first.id}\tparticipant\t'Aslı'",
        f"{second.id}\treviewer\t'Ece\\n9\\treviewer'",
    ]

    main(["revoke", str(second.id)])
    db.expire_all()
    assert [first.role, second.role] == ["participant", "participant"]


@pytest.mark.parametrize("command", ["grant", "revoke"])
def test_unknown_user_changes_nothing(db, command):
    db.add(User(name="Aslı", role="reviewer"))
    db.commit()
    with pytest.raises(SystemExit) as stopped:
        main([command, "999"])
    assert stopped.value.code not in (0, None)
    db.expire_all()
    assert [user.role for user in db.scalars(select(User))] == ["reviewer"]


def test_role_changes_reach_the_next_request(client, db):
    seed_cards(db)
    actor = login(client, db)
    url = "/api/cards"
    card = client.get(url).json()["items"][0]["id"]

    def visible():
        response = client.get(url)
        assert response.status_code == 200
        detail = client.get(f"{url}/{card}").json()
        assert detail["status"] == "published"
        return response.headers.get("x-reviewer"), detail["can_close"]

    assert visible() == (None, False)
    main(["grant", str(actor)])
    assert visible() == ("1", True)
    main(["revoke", str(actor)])
    assert visible() == (None, False)


def test_reviewer_dependency_refuses_a_participant(client, db):
    probe = FastAPI(lifespan=lifespan)

    @probe.get("/probe")
    def read(actor: Reviewer) -> int:
        return actor

    actor = login(client, db)
    with TestClient(probe, cookies=client.cookies) as browser:
        assert browser.get("/probe").status_code == 403
        main(["grant", str(actor)])
        assert browser.get("/probe").json() == actor
        main(["revoke", str(actor)])
        assert browser.get("/probe").status_code == 403
        browser.cookies.clear()
        assert browser.get("/probe").status_code == 401


def test_seed_creates_a_reviewer_only_in_the_isolated_environment(
    client, db, monkeypatch
):
    command = [sys.executable, "-m", "tests.seed", "--reviewer"]
    monkeypatch.delenv("ELSEFORM_E2E", raising=False)
    refused = subprocess.run(  # noqa: S603
        command, capture_output=True, text=True, check=False
    )
    assert refused.returncode != 0
    assert db.scalar(select(Invite.id)) is None

    monkeypatch.setenv("ELSEFORM_E2E", "1")
    created = subprocess.run(  # noqa: S603
        command, capture_output=True, text=True, check=True
    )
    response = client.post(
        "/api/invites/accept", json={"token": created.stdout.strip()}
    )
    assert response.status_code == 200
    assert client.get("/api/cards").headers["x-reviewer"] == "1"
