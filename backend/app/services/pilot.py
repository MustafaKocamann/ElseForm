from fastapi import HTTPException
from sqlalchemy import Interval, and_, func, literal_column, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, aliased

from app.models import Card, CardView, Pilot, PilotMember

# Hours do not depend on the session time zone. PostgreSQL days would.
LENGTH = literal_column("interval '336 hours'", Interval)
OPEN = and_(Pilot.starts_at <= func.now(), func.now() < Pilot.starts_at + LENGTH)


def countable(actor: int, card_id: int):
    """Select the open pilot, the reader and the card if this opening counts."""
    reader, author = aliased(PilotMember), aliased(PilotMember)
    return (
        select(Pilot.id, reader.user_id, Card.id)
        .join(reader, reader.pilot_id == Pilot.id)
        .join(author, author.pilot_id == Pilot.id)
        .join(Card, Card.author_id == author.user_id)
        .where(
            OPEN,
            reader.user_id == actor,
            author.user_id != actor,
            Card.id == card_id,
            Card.status == "published",
        )
    )


def count_view(db: Session, actor: int, card_id: int) -> bool:
    stored = select(CardView.card_id).where(
        CardView.pilot_id == Pilot.id,
        CardView.user_id == actor,
        CardView.card_id == card_id,
    )
    query = countable(actor, card_id).where(~stored.exists())
    return db.execute(query).first() is not None


def record_view(db: Session, actor: int, card_id: int) -> None:
    added = db.scalar(
        insert(CardView)
        .from_select(
            ["pilot_id", "user_id", "card_id", "first_viewed_at"],
            countable(actor, card_id).add_columns(func.now()),
        )
        .on_conflict_do_nothing()
        .returning(CardView.card_id)
    )
    if added is None:
        # A stored opening stays valid after the card is archived or closed.
        stored = db.scalar(
            select(CardView.card_id)
            .join(Pilot, Pilot.id == CardView.pilot_id)
            .where(OPEN, CardView.user_id == actor, CardView.card_id == card_id)
        )
        if stored is None:
            raise HTTPException(404)
    db.commit()
