from datetime import UTC, datetime, timedelta

import pytest
from seed import login
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from test_cards import member, new_card
from test_resubmission import FORM
from test_resubmission import send as resubmit

from app.models import Review
from app.reviewers import main

QUEUE = "/api/reviews/pending"
APPROVE = {"submission": 1, "decision": "approved"}
REJECT = {"submission": 1, "decision": "rejected", "reason": "Eksik adım"}


def add_card(db, author, **values):
    card = new_card(author, **values)
    db.add(card)
    db.commit()
    return card


def decide(client, card, body):
    return client.post(f"/api/cards/{card.id}/reviews", json=body)


def saved(db, card):
    db.expire_all()
    rows = db.scalars(
        select(Review).where(Review.card_id == card.id).order_by(Review.id)
    ).all()
    return card.status, [(row.submission, row.decision, row.reason) for row in rows]


def test_only_a_signed_in_reviewer_can_list_and_decide(client, db):
    author = member(db)
    card = add_card(db, author)
    assert client.get(QUEUE).status_code == 401
    assert decide(client, card, APPROVE).status_code == 401
    for user in (None, author):
        login(client, db, user)
        assert client.get(QUEUE).status_code == 403
        assert decide(client, card, APPROVE).status_code == 403
        assert client.post("/api/cards/999/reviews", json=APPROVE).status_code == 403
    login(client, db, member(db, "reviewer"))
    token = client.headers.pop("x-csrf-token")
    assert decide(client, card, APPROVE).status_code == 403
    client.headers["x-csrf-token"] = token
    url = f"/api/cards/{card.id}/reviews"
    wrong = client.post(url, json=APPROVE, headers={"origin": "http://other.invalid"})
    assert wrong.status_code == 403
    assert client.post("/api/cards/999/reviews", json=APPROVE).status_code == 404
    assert saved(db, card) == ("pending", [])


def test_queue_is_oldest_first_and_skips_own_and_decided_cards(client, db):
    author, reviewer = member(db), member(db, "reviewer")
    start = datetime(2026, 12, 1, tzinfo=UTC)
    # Two cards share a time, so the ID must break the tie across the page end.
    minutes = [14, 13, *range(12), 11]
    cards = [
        new_card(author, created_at=start + timedelta(minutes=minute))
        for minute in minutes
    ]
    cards[3].submission = 3
    db.add_all(cards)
    db.add(new_card(reviewer, created_at=start - timedelta(days=1)))
    for status in ("rejected", "published", "archived", "closed"):
        db.add(new_card(author, status=status, published_at=start))
    db.flush()
    for submission in (1, 2):
        db.add(
            Review(
                card_id=cards[3].id,
                reviewer_id=reviewer,
                submission=submission,
                decision="rejected",
                reason=f"reason {submission}",
            )
        )
    db.commit()
    login(client, db, reviewer)
    first = client.get(QUEUE).json()
    second = client.get(QUEUE, params={"cursor": first["next_cursor"]}).json()
    assert len(first["items"]) == 12 and second["next_cursor"] is None
    rows = first["items"] + second["items"]
    assert [row["id"] for row in rows] == [
        card.id for card in sorted(cards, key=lambda card: (card.created_at, card.id))
    ]
    assert {row["author"] for row in rows} == {"participant"}
    assert {row["status"] for row in rows} == {"pending"}
    for row in rows:
        returned = row["id"] == cards[3].id
        assert row["submission"] == (3 if returned else 1)
        assert row["previous_reason"] == ("reason 2" if returned else None)
        assert row["reason"] is None
    assert client.get(QUEUE, params={"cursor": "bad"}).status_code == 422


def test_approval_publishes_the_card_and_shares_one_time(client, db):
    card = add_card(db, member(db))
    reviewer = member(db, "reviewer")
    login(client, db, reviewer)
    response = decide(client, card, APPROVE)
    assert response.status_code == 200
    view = response.json()
    created_at = datetime.fromisoformat(view.pop("created_at"))
    assert view == {
        "card_id": card.id,
        "submission": 1,
        "decision": "approved",
        "reason": None,
    }
    assert saved(db, card) == ("published", [(1, "approved", None)])
    review = db.scalars(select(Review)).one()
    assert review.reviewer_id == reviewer
    assert review.created_at == card.published_at == created_at
    assert client.get("/api/cards").json()["items"][0]["id"] == card.id
    assert client.get(QUEUE).json()["items"] == []


@pytest.mark.parametrize("size", [0, 1, 500, 501])
def test_rejection_reason_limits(client, db, size):
    author = member(db)
    card = add_card(db, author)
    login(client, db, member(db, "reviewer"))
    reason = "ş" * size
    response = decide(client, card, REJECT | {"reason": f" {reason}\n"})
    if size in (0, 501):
        code = "too_long" if size else "too_short"
        assert response.status_code == 422
        assert response.json() == {"detail": [{"field": "reason", "code": code}]}
        assert saved(db, card) == ("pending", [])
        return
    assert response.status_code == 200
    assert saved(db, card) == ("rejected", [(1, "rejected", reason)])
    assert card.published_at is None
    login(client, db, author)
    (row,) = client.get("/api/me/cards").json()["items"]
    assert (row["status"], row["reason"]) == ("rejected", reason)


def test_decision_applies_only_to_the_pending_submission_it_names(client, db):
    author = member(db)
    card = add_card(db, author, submission=2)
    login(client, db, member(db, "reviewer"))
    for submission in (1, 3):
        for body in (APPROVE, REJECT):
            stale = decide(client, card, body | {"submission": submission})
            assert stale.status_code == 409
    assert saved(db, card) == ("pending", [])
    for status in ("rejected", "published", "archived"):
        other = add_card(db, author, status=status, published_at=datetime.now(UTC))
        assert decide(client, other, APPROVE).status_code == 409
        assert saved(db, other) == (status, [])


def test_only_the_same_reviewer_can_repeat_an_identical_decision(client, db):
    author, first, second = member(db), member(db, "reviewer"), member(db, "reviewer")
    card = add_card(db, author)
    login(client, db, first)
    original = decide(client, card, REJECT).json()
    changes = ({"reason": "Farklı"}, APPROVE | {"reason": None}, {"submission": 2})
    # A repeat still answers after the author resubmits and the card is archived.
    for status, submission in (("rejected", 1), ("pending", 2), ("archived", 2)):
        card.status, card.submission = status, submission
        db.commit()
        repeat = decide(client, card, REJECT)
        assert repeat.status_code == 200 and repeat.json() == original
        if status != "pending":
            for change in changes:
                assert decide(client, card, REJECT | change).status_code == 409
    login(client, db, second)
    assert decide(client, card, REJECT).status_code == 409
    assert saved(db, card) == ("archived", [(1, "rejected", REJECT["reason"])])


def test_reviewer_cannot_decide_on_their_own_card(client, db):
    reviewer = member(db, "reviewer")
    card = add_card(db, reviewer)
    login(client, db, reviewer)
    for body in (APPROVE, REJECT):
        assert decide(client, card, body).status_code == 403
    assert saved(db, card) == ("pending", [])


def test_closed_card_is_missing_for_a_repeated_decision(client, db):
    author, reviewer = member(db), member(db, "reviewer")
    card, own = add_card(db, author), add_card(db, reviewer)
    login(client, db, reviewer)
    assert decide(client, card, APPROVE).status_code == 200
    for row in (card, own):
        row.status = "closed"
    db.commit()
    missing = client.post("/api/cards/999/reviews", json=APPROVE)
    for row in (card, own):
        response = decide(client, row, APPROVE)
        assert response.status_code == 404 and response.json() == missing.json()


def test_revoked_role_blocks_the_next_decision(client, db):
    author, reviewer = member(db), member(db, "reviewer")
    first, second = add_card(db, author), add_card(db, author)
    login(client, db, reviewer)
    assert decide(client, first, APPROVE).status_code == 200
    main(["revoke", str(reviewer)])
    assert decide(client, second, APPROVE).status_code == 403
    assert decide(client, first, APPROVE).status_code == 403
    assert client.get(QUEUE).status_code == 403
    assert saved(db, second) == ("pending", [])


def test_failed_commit_saves_neither_the_decision_nor_the_status(
    client, db, monkeypatch, caplog
):
    card = add_card(db, member(db))
    login(client, db, member(db, "reviewer"))

    def fail(session):
        session.flush()
        raise SQLAlchemyError("private-marker")

    with monkeypatch.context() as patch:
        patch.setattr(Session, "commit", fail)
        response = decide(client, card, REJECT)
    assert response.status_code == 503 and response.json() == {"detail": "unavailable"}
    assert "private-marker" not in caplog.text
    assert saved(db, card) == ("pending", [])
    assert decide(client, card, REJECT).status_code == 200
    assert saved(db, card)[0] == "rejected"


def test_reviewer_decides_on_the_corrected_submission(client, db):
    author, reviewer = member(db), member(db, "reviewer")
    card = add_card(db, author)
    login(client, db, reviewer)
    rejection = decide(client, card, REJECT).json()
    login(client, db, author)
    assert resubmit(client, card.id, FORM).json()["status"] == "pending"

    login(client, db, reviewer)
    (row,) = client.get(QUEUE).json()["items"]
    assert (row["id"], row["submission"], row["title"], row["previous_reason"]) == (
        card.id,
        2,
        FORM["title"],
        REJECT["reason"],
    )
    # An open screen still shows the first submission.
    assert decide(client, card, APPROVE).status_code == 409
    assert decide(client, card, REJECT | {"reason": "Yeni"}).status_code == 409
    assert decide(client, card, REJECT).json() == rejection
    first = (1, "rejected", REJECT["reason"])
    assert saved(db, card) == ("pending", [first])
    assert decide(client, card, APPROVE | {"submission": 2}).status_code == 200
    assert saved(db, card) == ("published", [first, (2, "approved", None)])
    login(client, db, author)
    repeat = resubmit(client, card.id, FORM)
    assert repeat.status_code == 200 and repeat.json()["status"] == "published"
