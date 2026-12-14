import os
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import select

from app.auth import Actor, Database
from app.models import Bookmark, Trial, User
from app.schemas import Category, Detail, Page, Preview, TrialView
from app.services.cards import cards, preview, published, trials

router = APIRouter(prefix="/api/cards")


@router.get("")
def feed(
    db: Database,
    actor: Actor,
    category: Category | None = None,
    cursor: str | None = None,
) -> Page[Preview]:
    return cards(db, actor, cursor, category)


@router.get("/{card_id}")
def detail(card_id: int, db: Database, actor: Actor) -> Detail:
    card = published(db, card_id)
    author = db.get_one(User, card.author_id)
    saved = db.scalar(
        select(Bookmark.id).where(
            Bookmark.user_id == actor, Bookmark.card_id == card_id
        )
    )
    tried = db.scalar(
        select(Trial.id)
        .where(Trial.user_id == actor, Trial.card_id == card_id)
        .limit(1)
    )
    summary = preview(card, author.name, saved is not None)
    return Detail(
        **summary.model_dump(),
        difference=card.difference,
        materials=card.materials,
        minutes=card.minutes,
        steps=card.steps,
        has_tried=tried is not None,
        trials=trials(db, card),
    )


@router.get("/{card_id}/trials")
def history(
    card_id: int, db: Database, actor: Actor, cursor: str | None = None
) -> Page[TrialView]:
    return trials(db, published(db, card_id), cursor)


@router.get("/{card_id}/photo")
def photo(card_id: int, db: Database, actor: Actor) -> FileResponse:
    card = published(db, card_id)
    root = Path(os.getenv("CARD_PHOTO_DIR", "/app/photos")).resolve()
    path = (root / card.photo_key).resolve()
    if path.parent != root or path.suffix != ".webp" or not path.is_file():
        raise HTTPException(404)
    return FileResponse(path, media_type="image/webp")
