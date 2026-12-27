from base64 import urlsafe_b64decode, urlsafe_b64encode
from collections.abc import Callable
from contextlib import closing
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import NotNullable, select, tuple_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models import Bookmark, Card, Trial, User
from app.schemas import AuthorCard, CardInput, Page, Preview, TrialView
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


def published(db: Session, card_id: int, *, lock: bool = False) -> Card:
    query = select(Card).where(Card.id == card_id, Card.status == "published")
    card = db.scalar(query.with_for_update(read=True) if lock else query)
    if not card:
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


def author_view(card: Card) -> AuthorCard:
    return AuthorCard.model_validate(
        {**vars(card), "photo": f"/api/cards/{card.id}/photo", "reason": None}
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
        row = db.scalar(
            select(Card).where(
                Card.author_id == actor, Card.request_id == form.request_id
            )
        )
        if row is None:
            return None
        if row.status not in ("pending", "published"):
            raise HTTPException(404)
        if any(getattr(row, k) != v for k, v in values.items()):
            raise HTTPException(409)
        return author_view(row)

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


def rollback_photo(db: Session, created: images.Created) -> None:
    db.rollback()
    with db.begin():
        if not images.discard_unbound(db, created):
            raise images.StorageError


def own_cards(db: Session, actor: int, cursor: str | None) -> Page[AuthorCard]:
    query = select(Card).where(
        Card.author_id == actor, Card.status.in_(("pending", "published"))
    )
    if cursor:
        query = query.where(tuple_(Card.created_at, Card.id) < after(cursor))
    rows = db.scalars(
        query.order_by(Card.created_at.desc(), Card.id.desc()).limit(13)
    ).all()
    return Page[AuthorCard](
        items=[author_view(row) for row in rows[:12]],
        next_cursor=cursor_for(rows[11].created_at, rows[11].id)
        if len(rows) > 12
        else None,
    )
