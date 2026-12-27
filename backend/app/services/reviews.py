from collections.abc import Generator
from contextlib import contextmanager
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import NotNullable, and_, func, select, tuple_
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models import Card, Review, User
from app.schemas import AuthorCard, DecisionInput, Page, PendingCard, ReviewView
from app.services.cards import after, author_view, cursor_for


def pending(db: Session, actor: int, cursor: str | None) -> Page[PendingCard]:
    query = (
        select(Card, User.name, Review.reason)
        .join(User, User.id == Card.author_id)
        .outerjoin(
            Review,
            and_(
                Review.card_id == Card.id,
                Review.submission == Card.submission - 1,
                Review.decision == "rejected",
            ),
        )
        .where(Card.status == "pending", Card.author_id != actor)
    )
    if cursor:
        query = query.where(tuple_(Card.created_at, Card.id) > after(cursor))
    rows = db.execute(query.order_by(Card.created_at, Card.id).limit(13)).all()
    return Page[PendingCard](
        items=[
            PendingCard(
                **author_view(card).model_dump(), author=author, previous_reason=reason
            )
            for card, author, reason in rows[:12]
        ],
        next_cursor=cursor_for(rows[11][0].created_at, rows[11][0].id)
        if len(rows) > 12
        else None,
    )


@contextmanager
def writing() -> Generator[None]:
    # A database error can quote the reason, so it must not reach the logs.
    try:
        yield
    except SQLAlchemyError:
        raise HTTPException(503, "unavailable") from None


def lock(db: Session, card_id: int, author: int | None = None) -> Card:
    query = select(Card).where(Card.id == card_id)
    if author is not None:
        query = query.where(Card.author_id == author)
    card = db.scalar(query.with_for_update())
    if card is None:
        raise HTTPException(404)
    return card


def now(db: Session) -> datetime:
    # The transaction time would be earlier than the wait for the lock.
    return db.scalars(select(NotNullable(func.clock_timestamp()))).one()


def review_view(review: Review) -> ReviewView:
    return ReviewView.model_validate(review, from_attributes=True)


def decide(db: Session, actor: int, card_id: int, body: DecisionInput) -> ReviewView:
    with writing():
        card = lock(db, card_id)
        if card.status == "closed":
            raise HTTPException(404)
        if card.author_id == actor:
            raise HTTPException(403)
        saved = db.scalar(
            select(Review).where(
                Review.card_id == card_id,
                Review.reviewer_id == actor,
                Review.submission == body.submission,
                Review.decision == body.decision,
                Review.reason.is_not_distinct_from(body.reason),
            )
        )
        if saved is not None:
            return review_view(saved)
        if card.status != "pending" or card.submission != body.submission:
            raise HTTPException(409)
        stamp = now(db)
        review = Review(
            card_id=card_id,
            reviewer_id=actor,
            submission=body.submission,
            decision=body.decision,
            reason=body.reason,
            created_at=stamp,
        )
        db.add(review)
        if body.decision == "approved":
            card.status, card.published_at = "published", stamp
        else:
            card.status = "rejected"
        db.commit()
        return review_view(review)


def archive(db: Session, actor: int, card_id: int) -> AuthorCard:
    with writing():
        card = lock(db, card_id, author=actor)
        if card.status == "closed":
            raise HTTPException(404)
        if card.status == "published":
            card.status, card.archived_at = "archived", now(db)
            db.commit()
        elif card.status != "archived":
            raise HTTPException(409)
        return author_view(card)


def close(db: Session, actor: int, card_id: int, reason: str) -> ReviewView:
    with writing():
        card = lock(db, card_id)
        if card.status == "closed":
            return review_view(
                db.scalars(
                    select(Review).where(
                        Review.card_id == card_id, Review.decision == "closed"
                    )
                ).one()
            )
        if card.status not in ("published", "archived"):
            raise HTTPException(409)
        review = Review(
            card_id=card_id,
            reviewer_id=actor,
            submission=card.submission,
            decision="closed",
            reason=reason,
            created_at=now(db),
        )
        db.add(review)
        card.status = "closed"
        db.commit()
        return review_view(review)
