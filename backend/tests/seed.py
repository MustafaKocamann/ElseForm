import json
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from secrets import token_urlsafe
from uuid import uuid4

from sqlalchemy import literal, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth import digest
from app.models import Card, Invite, Pilot, PilotMember, Trial, User
from app.services.pilot import ENDS_AT
from app.services.reviews import now


def issue(db: Session, user_id: int | None = None, days: int = 1) -> str:
    token = token_urlsafe()
    db.add(
        Invite(
            digest=digest(token),
            expires_at=datetime.now(UTC) + timedelta(days=days),
            user_id=user_id,
        )
    )
    db.commit()
    return token


def login(client, db, user_id=None):
    response = client.post(
        "/api/invites/accept", json={"token": issue(db, user_id), "name": "Aslı"}
    )
    response.raise_for_status()
    identity = response.json()
    client.headers["X-CSRF-Token"] = identity["csrf"]
    return identity["id"]


def in_order[T](db: Session, card_id: int, *requests: Callable[[], T]) -> list[T]:
    """Queue every request on the card lock, then let them run in this order."""
    engine = db.get_bind()
    waiting = text(
        "SELECT count(*) FROM pg_stat_activity "
        "WHERE datname = current_database() AND wait_event_type = 'Lock'"
    )
    with (
        ThreadPoolExecutor(len(requests)) as pool,
        Session(engine) as gate,
        Session(engine) as observer,
    ):
        gate.scalar(select(Card.id).where(Card.id == card_id).with_for_update())
        jobs = []
        for request in requests:
            jobs.append(pool.submit(request))
            deadline = time.monotonic() + 10
            while observer.scalar(waiting) != len(jobs):
                if time.monotonic() > deadline:
                    raise AssertionError("The request did not wait for the card lock")
                observer.rollback()
                time.sleep(0.02)
            observer.rollback()
        gate.rollback()
        return [job.result(20) for job in jobs]


def seed_cards(db: Session):
    data = json.loads(
        (Path(__file__).parent / "fixtures/cards.json").read_text(encoding="utf-8")
    )
    authors = {row["author"]: User(name=row["author"]) for row in data}
    db.add_all(authors.values())
    db.flush()
    for row in data:
        trials = row.pop("trials")
        row.pop("id")
        author = authors[row.pop("author")]
        timestamp = datetime.fromisoformat(row.pop("published_at"))
        photo = row.pop("photo")
        card = Card(
            **row,
            author_id=author.id,
            request_id=uuid4(),
            photo_key=photo,
            status="published",
            published_at=timestamp,
        )
        db.add(card)
        db.flush()
        for i, trial in enumerate(trials):
            db.add(
                Trial(
                    card_id=card.id,
                    user_id=authors[trial["author"]].id,
                    note=trial["note"],
                    outcome=trial["outcome"],
                    request_id=uuid4(),
                    created_at=timestamp + timedelta(minutes=10 - i),
                )
            )
    db.commit()


def pilot_member(db: Session) -> int:
    """Add every published author and one new guest to a shared open pilot."""
    # Parallel test workers wait here, so the second one finds the same pilot.
    db.execute(text("LOCK TABLE pilots IN SHARE ROW EXCLUSIVE MODE"))
    stamp = now(db)
    pilot = db.scalar(select(Pilot).where(ENDS_AT > stamp).limit(1))
    if pilot is None:
        pilot = Pilot(starts_at=stamp)
        db.add(pilot)
    guest = User(name="Pilot üyesi")
    db.add(guest)
    db.flush()
    db.add(PilotMember(pilot_id=pilot.id, user_id=guest.id))
    authors = select(literal(pilot.id), Card.author_id).where(
        Card.status == "published"
    )
    db.execute(
        insert(PilotMember)
        .from_select(["pilot_id", "user_id"], authors.distinct())
        .on_conflict_do_nothing()
    )
    return guest.id


if __name__ == "__main__":
    import os
    import sys

    from app.database import open_engine

    if os.environ.get("ELSEFORM_E2E") != "1":
        raise SystemExit("Yalnızca izole test ortamında kullanılabilir.")
    with Session(open_engine()) as db:
        db.execute(text("LOCK TABLE cards IN SHARE ROW EXCLUSIVE MODE"))
        if db.scalar(select(Card.id).limit(1)) is None:
            seed_cards(db)
        # Starting Python is slow, so one run can issue several invitations.
        for target in sys.argv[1:] or ["--new"]:
            if target == "--new":
                print(issue(db))
            elif target == "--expired":
                print(issue(db, days=-1))
            elif target == "--reviewer":
                reviewer = User(name="İnceleyen", role="reviewer")
                db.add(reviewer)
                db.flush()
                print(issue(db, reviewer.id))
            elif target == "--pilot-member":
                # The invitation commits the pilot and its members with it.
                print(issue(db, pilot_member(db)))
            else:
                print(issue(db, int(target)))
