from base64 import urlsafe_b64decode, urlsafe_b64encode
from collections.abc import Callable
from contextlib import closing, nullcontext
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import ColumnElement, NotNullable, and_, or_, select, tuple_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, aliased

from app.models import Bookmark, Card, Review, Trial, User
from app.schemas import (
    AuthorCard,
    CardInput,
    Page,
    Preview,
    ResubmissionInput,
    TrialView,
)
from app.services import images


def after(cursor: str):
    try:
        time, key = urlsafe_b64decode(cursor).decode().split("|")
        stamp = datetime.fromisoformat(time)
        if stamp.tzinfo is None or not 0 < int(key) < 2**31:
            raise ValueError
        return stamp, int(key)
    except (ValueError, OverflowError) as exc:
        raise HTTPException(422, "Geçersiz imleç") from exc


def cursor_for(time: datetime, key: int) -> str:
    return urlsafe_b64encode(f"{time.isoformat()}|{key}".encode()).decode()


def lock_published(db: Session, card_id: int) -> Card:
    card = db.scalar(
        select(Card)
        .where(Card.id == card_id, Card.status == "published")
        .with_for_update(read=True)
    )
    if not card:
        raise HTTPException(404)
    return card


def readable(actor: int, reviewer: bool) -> ColumnElement[bool]:
    # The alias keeps this condition separate from a trial in the outer query.
    own = aliased(Trial)
    tried = select(own.id).where(own.card_id == Card.id, own.user_id == actor).exists()
    archived = and_(Card.status == "archived", Card.published_at.is_not(None))
    if not reviewer:
        archived = and_(archived, or_(Card.author_id == actor, tried))
    return or_(Card.status == "published", archived)


def photo_readable(actor: int, reviewer: bool) -> ColumnElement[bool]:
    pending = Card.status == "pending"
    if not reviewer:
        pending = and_(pending, Card.author_id == actor)
    return or_(
        readable(actor, reviewer),
        pending,
        and_(Card.author_id == actor, Card.status.in_(("rejected", "archived"))),
    )


def find(db: Session, card_id: int, access: ColumnElement[bool]) -> Card:
    card = db.scalar(select(Card).where(Card.id == card_id, access))
    if card is None:
        raise HTTPException(404)
    return card


def preview(card: Card, author: str, saved: bool) -> Preview:
    return Preview.model_validate(
        {
            "id": card.id,
            "title": card.title,
            "photo_alt": card.photo_alt,
            "photo_equivalent": card.photo_equivalent,
            "category": card.category,
            "author": author,
            "photo": f"/api/cards/{card.id}/photo",
            "published_at": card.published_at,
            "is_saved": saved,
        }
    )


def saved_by(actor: int):
    return (Bookmark.card_id == Card.id) & (Bookmark.user_id == actor)


def cards(
    db: Session,
    actor: int,
    cursor: str | None,
    category: str | None = None,
    *,
    saved: bool = False,
) -> Page[Preview]:
    stamp = Bookmark.created_at if saved else NotNullable(Card.published_at)
    query = (
        select(Card, User.name, Bookmark.id, stamp)
        .join(User, User.id == Card.author_id)
        .join(Bookmark, saved_by(actor), isouter=not saved)
        .where(Card.status == "published")
    )
    if category:
        query = query.where(Card.category == category)
    if cursor:
        query = query.where(tuple_(stamp, Card.id) < after(cursor))
    rows = db.execute(query.order_by(stamp.desc(), Card.id.desc()).limit(13)).all()
    return Page[Preview](
        items=[
            preview(card, author, key is not None) for card, author, key, _ in rows[:12]
        ],
        next_cursor=cursor_for(rows[11][3], rows[11][0].id) if len(rows) > 12 else None,
    )


def trial_view(row: Trial, author: str, card: Card) -> TrialView:
    return TrialView.model_validate(
        {
            "id": row.id,
            "note": row.note,
            "outcome": row.outcome,
            "author": author,
            "is_owner": row.user_id == card.author_id,
            "photo": f"/api/cards/{row.card_id}/trials/{row.id}/photo"
            if row.photo_key is not None
            else None,
            "photo_alt": row.photo_alt if row.photo_key is not None else None,
            "photo_equivalent": row.photo_equivalent
            if row.photo_key is not None
            else None,
        }
    )


def trials(db: Session, card: Card, cursor: str | None = None) -> Page[TrialView]:
    query = select(Trial, User.name).join(User).where(Trial.card_id == card.id)
    if cursor:
        query = query.where(tuple_(Trial.created_at, Trial.id) < after(cursor))
    rows = db.execute(
        query.order_by(Trial.created_at.desc(), Trial.id.desc()).limit(6)
    ).all()
    return Page[TrialView](
        items=[trial_view(row, author, card) for row, author in rows[:5]],
        next_cursor=cursor_for(rows[4][0].created_at, rows[4][0].id)
        if len(rows) > 5
        else None,
    )


def author_view(card: Card, reason: str | None = None) -> AuthorCard:
    return AuthorCard.model_validate(
        {**vars(card), "photo": f"/api/cards/{card.id}/photo", "reason": reason}
    )


def authored(actor: int):
    # Each submission has at most one rejection, so this adds no rows.
    return (
        select(Card, Review.reason)
        .outerjoin(
            Review,
            and_(
                Review.card_id == Card.id,
                Review.submission == Card.submission,
                Review.decision == "rejected",
            ),
        )
        .where(Card.author_id == actor)
    )


def create_card(
    db: Session,
    actor: int,
    form: CardInput,
    photo: images.Prepared,
    authenticate: Callable[[], int],
) -> tuple[AuthorCard, int]:
    values = form.model_dump() | {"author_id": actor, "photo_sha256": photo.digest}

    def replay() -> AuthorCard | None:
        if authenticate() != actor:
            raise HTTPException(401)
        found = db.execute(
            authored(actor).where(Card.request_id == form.request_id)
        ).one_or_none()
        if found is None:
            return None
        row, reason = found
        if row.status == "closed":
            raise HTTPException(404)
        if any(getattr(row, k) != v for k, v in values.items()):
            raise HTTPException(409)
        return author_view(row, reason)

    try:
        if existing := replay():
            return existing, 200
        with closing(images.store(db, photo)) as created:
            try:
                statement = (
                    insert(Card)
                    .values(**values, photo_key=created.key_for(db), status="pending")
                    .on_conflict_do_nothing(
                        index_elements=[Card.author_id, Card.request_id]
                    )
                    .returning(Card)
                )
                row = db.scalar(statement)
                result = author_view(row) if row is not None else None
            except (SQLAlchemyError, images.StorageError):
                rollback_photo(db, created)
                raise
            if result is not None:
                # An uncertain commit must leave the file for reconciliation.
                db.commit()
                return result, 201
            rollback_photo(db, created)
        if winner := replay():
            return winner, 200
        raise images.StorageError
    except (SQLAlchemyError, images.StorageError):
        raise HTTPException(503, "unavailable") from None


def resubmit_card(
    db: Session,
    actor: int,
    card_id: int,
    form: ResubmissionInput,
    photo: images.Prepared | None,
    authenticate: Callable[[], int],
) -> AuthorCard:
    values = form.model_dump(exclude={"submission"}) | {
        "submission": form.submission + 1,
        "resubmit_photo": photo is not None,
    }
    if photo:
        values["photo_sha256"] = photo.digest
    try:
        if authenticate() != actor:
            raise HTTPException(401)
        card = db.scalar(
            select(Card)
            .where(Card.id == card_id, Card.author_id == actor)
            .with_for_update()
        )
        if card is None or card.status == "closed":
            raise HTTPException(404)
        if all(getattr(card, key) == value for key, value in values.items()):
            # Read the reason after the lock, because a review may have just finished.
            reason = db.scalar(
                select(Review.reason).where(
                    Review.card_id == card_id,
                    Review.submission == card.submission,
                    Review.decision == "rejected",
                )
            )
            return author_view(card, reason)
        if card.status != "rejected" or card.submission != form.submission:
            raise HTTPException(409)
        with closing(images.store(db, photo)) if photo else nullcontext() as created:
            try:
                if created:
                    # Maintenance removes the replaced file after the commit.
                    values["photo_key"] = created.key_for(db)
                for key, value in values.items():
                    setattr(card, key, value)
                card.status = "pending"
                db.flush()
                result = author_view(card)
            except (SQLAlchemyError, images.StorageError):
                if created:
                    rollback_photo(db, created)
                raise
            # An uncertain commit must leave the file for reconciliation.
            db.commit()
            return result
    except (SQLAlchemyError, images.StorageError):
        raise HTTPException(503, "unavailable") from None


def rollback_photo(db: Session, created: images.Created) -> None:
    db.rollback()
    with db.begin():
        if not images.discard_unbound(db, created):
            raise images.StorageError


def own_cards(db: Session, actor: int, cursor: str | None) -> Page[AuthorCard]:
    query = authored(actor).where(Card.status != "closed")
    if cursor:
        query = query.where(tuple_(Card.created_at, Card.id) < after(cursor))
    rows = db.execute(
        query.order_by(Card.created_at.desc(), Card.id.desc()).limit(13)
    ).all()
    return Page[AuthorCard](
        items=[author_view(card, reason) for card, reason in rows[:12]],
        next_cursor=cursor_for(rows[11][0].created_at, rows[11][0].id)
        if len(rows) > 12
        else None,
    )
