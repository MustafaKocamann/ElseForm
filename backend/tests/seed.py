import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from secrets import token_urlsafe
from uuid import uuid4

from sqlalchemy.orm import Session

from app.auth import digest
from app.models import Card, Invite, Trial, User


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


if __name__ == "__main__":
    import os
    import sys

    from sqlalchemy import select, text

    from app.database import open_engine

    if os.environ.get("ELSEFORM_E2E") != "1":
        raise SystemExit("Yalnızca izole test ortamında kullanılabilir.")
    with Session(open_engine()) as db:
        db.execute(text("LOCK TABLE cards IN SHARE ROW EXCLUSIVE MODE"))
        if db.scalar(select(Card.id).limit(1)) is None:
            seed_cards(db)
        if sys.argv[1:] == ["--expired"]:
            print(issue(db, days=-1))
        elif sys.argv[1:] == ["--reviewer"]:
            reviewer = User(name="İnceleyen", role="reviewer")
            db.add(reviewer)
            db.flush()
            print(issue(db, reviewer.id))
        else:
            print(issue(db, int(sys.argv[1]) if len(sys.argv) > 1 else None))
