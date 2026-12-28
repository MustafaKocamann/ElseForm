from dataclasses import dataclass
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import Interval, and_, func, literal_column, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, aliased

from app.models import Card, CardView, Pilot, PilotMember, Trial

# Hours do not depend on the session time zone. PostgreSQL days would.
LENGTH = literal_column("interval '336 hours'", Interval)
ENDS_AT = Pilot.starts_at + LENGTH
OPEN = and_(Pilot.starts_at <= func.now(), func.now() < ENDS_AT)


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
    # PostgreSQL raises an error for a number that does not fit the column.
    if not 0 < card_id < 2**31:
        raise HTTPException(404)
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


@dataclass(frozen=True)
class Report:
    starts_at: datetime
    ends_at: datetime
    ended: bool
    active: int
    triers: int
    cards: int
    missing: list[tuple[int, int]]

    @property
    def conversion(self) -> float | None:
        return 100 * self.triers / self.active if self.active else None


def report(db: Session) -> Report | None:
    """Count the latest pilot by the rules in SPEC section 5."""
    # Read the state first, so trials saved until the end are in a final report.
    pilot = db.execute(
        select(Pilot.id, Pilot.starts_at, ENDS_AT, ENDS_AT <= func.now())
        .order_by(Pilot.starts_at.desc(), Pilot.id.desc())
        .limit(1)
    ).one_or_none()
    if pilot is None:
        return None
    key, starts_at, ends_at, ended = pilot
    trier, author = aliased(PilotMember), aliased(PilotMember)
    # Read trials before openings, so an opening saved meanwhile is not missing.
    tried = {
        (user, card)
        for user, card in db.execute(
            select(Trial.user_id, Trial.card_id)
            .join(Card, Card.id == Trial.card_id)
            .join(trier, trier.user_id == Trial.user_id)
            .join(author, author.user_id == Card.author_id)
            .join(Pilot, Pilot.id == trier.pilot_id)
            .where(
                Pilot.id == key,
                author.pilot_id == key,
                Trial.user_id != Card.author_id,
                Trial.created_at >= Pilot.starts_at,
                Trial.created_at < ENDS_AT,
            )
            .distinct()
        )
    }
    viewed = {
        (user, card)
        for user, card in db.execute(
            select(CardView.user_id, CardView.card_id).where(CardView.pilot_id == key)
        )
    }
    active = {user for user, _ in viewed}
    counted = [(user, card) for user, card in tried if user in active]
    return Report(
        starts_at=starts_at,
        ends_at=ends_at,
        ended=ended,
        active=len(active),
        triers=len({user for user, _ in counted}),
        cards=len({card for _, card in counted}),
        missing=sorted(tried - viewed),
    )
