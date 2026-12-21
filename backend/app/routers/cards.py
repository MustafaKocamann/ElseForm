from typing import BinaryIO

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from starlette.types import Receive, Scope, Send

from app.auth import Actor, Database
from app.models import Bookmark, Trial, User
from app.schemas import Category, Detail, Page, Preview, TrialView
from app.services import images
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


class PhotoResponse(StreamingResponse):
    def __init__(self, file: BinaryIO):
        self.file = file
        super().__init__(self.chunks(), media_type="image/webp")

    def chunks(self):
        try:
            while data := self.file.read(65536):
                yield data
        except OSError:
            raise images.StorageError from None

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            self.file.close()


@router.get(
    "/{card_id}/photo",
    response_class=StreamingResponse,
    responses={
        200: {
            "content": {
                "image/webp": {"schema": {"type": "string", "format": "binary"}}
            }
        },
        401: {"description": "Authentication required"},
        404: {"description": "Photo unavailable"},
        503: {"description": "Temporary storage failure"},
    },
)
def photo(card_id: int, db: Database, actor: Actor) -> PhotoResponse:
    card = published(db, card_id)
    try:
        return PhotoResponse(images.open_photo(card.photo_key))
    except images.MissingPhoto:
        raise HTTPException(404) from None
    except images.StorageError:
        raise HTTPException(503, detail="unavailable") from None
