from fastapi import APIRouter

from app.auth import Actor, Database
from app.schemas import BookmarkState, Page, Preview, RecordId
from app.services.bookmarks import set_bookmark
from app.services.cards import cards

router = APIRouter(prefix="/api/me/bookmarks")


@router.get("")
def saved(db: Database, actor: Actor, cursor: str | None = None) -> Page[Preview]:
    return cards(db, actor, cursor, saved=True)


@router.put("/{card_id}", response_model=BookmarkState)
def save(card_id: RecordId, db: Database, actor: Actor):
    return set_bookmark(db, actor, card_id, True)


@router.delete("/{card_id}", response_model=BookmarkState)
def remove(card_id: RecordId, db: Database, actor: Actor):
    return set_bookmark(db, actor, card_id, False)
