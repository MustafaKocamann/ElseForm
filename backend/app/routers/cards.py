from typing import BinaryIO

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from starlette.concurrency import run_in_threadpool
from starlette.types import Receive, Scope, Send

from app.auth import Actor, Database, authenticated
from app.models import Bookmark, Trial, User
from app.routers.card_form import prepare_form, prepare_resubmission, upload
from app.schemas import (
    AuthorCard,
    CardInput,
    Category,
    Detail,
    Page,
    Preview,
    RecordId,
    ResubmissionInput,
    TrialPhotoInput,
    TrialView,
    ValidationResponse,
)
from app.services import images
from app.services.cards import (
    cards,
    create_card,
    find,
    own_cards,
    photo_readable,
    preview,
    readable,
    resubmit_card,
    trials,
)
from app.services.pilot import count_view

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
def detail(card_id: RecordId, request: Request, db: Database, actor: Actor) -> Detail:
    card = find(db, card_id, readable(actor, request.state.reviewer))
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
    return Detail.model_validate(
        {
            **summary.model_dump(),
            "difference": card.difference,
            "materials": card.materials,
            "minutes": card.minutes,
            "steps": card.steps,
            "has_tried": tried is not None,
            "trials": trials(db, card),
            "status": card.status,
            "can_close": request.state.reviewer,
            "count_view": count_view(db, actor, card_id),
        }
    )


@router.get("/{card_id}/trials")
def history(
    card_id: RecordId,
    request: Request,
    db: Database,
    actor: Actor,
    cursor: str | None = None,
) -> Page[TrialView]:
    card = find(db, card_id, readable(actor, request.state.reviewer))
    return trials(db, card, cursor)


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
def photo(
    card_id: RecordId, request: Request, db: Database, actor: Actor
) -> PhotoResponse:
    card = find(db, card_id, photo_readable(actor, request.state.reviewer))
    try:
        return PhotoResponse(images.open_photo(card.photo_key))
    except images.MissingPhoto:
        raise HTTPException(404) from None
    except images.StorageError:
        raise HTTPException(503, detail="unavailable") from None


mine = APIRouter(prefix="/api/me/cards")


@mine.get("", responses={401: {"description": "Authentication required"}})
def mine_list(
    db: Database, actor: Actor, cursor: str | None = None
) -> Page[AuthorCard]:
    return own_cards(db, actor, cursor)


def auth_parameters(*, write: bool):
    required = [("cookie", "elseform")]
    if write:
        required.extend([("header", "Origin"), ("header", "X-CSRF-Token")])
    return [
        {"in": location, "name": name, "required": True, "schema": {"type": "string"}}
        for location, name in required
    ]


def upload_schema(
    model: type[CardInput] | type[TrialPhotoInput] | type[ResubmissionInput],
    *,
    photo_required: bool = True,
):
    fields = model.model_json_schema()
    fields["properties"]["photo"] = {
        "type": "string",
        "format": "binary",
        "description": "Single JPEG, PNG or WebP, up to 5000000 bytes",
    }
    fields["properties"]["photo_equivalent"] = {
        "type": "string",
        "enum": ["true", "false"],
    }
    if photo_required:
        fields["required"].append("photo")
    fields["if"] = {"properties": {"photo_equivalent": {"const": "false"}}}
    fields["then"] = {
        "required": ["photo_alt"],
        "properties": {"photo_alt": {"type": "string", "pattern": r"\S"}},
    }
    return {
        "parameters": auth_parameters(write=True),
        "requestBody": {
            "description": "Maximum 5100000 bytes including all parts and boundaries.",
            "required": True,
            "content": {"multipart/form-data": {"schema": fields}},
        },
    }


def upload_responses() -> dict[int | str, dict]:
    return {
        401: {"description": "Authentication failed"},
        403: {"description": "Origin or CSRF missing or invalid"},
        404: {"description": "Card unavailable"},
        409: {"description": "Request conflict"},
        413: {"description": "File or request too large"},
        422: {"model": ValidationResponse},
        503: {
            "description": "Unavailable",
            "headers": {
                "Retry-After": {
                    "schema": {"type": "integer"},
                    "description": "One second when busy",
                }
            },
        },
    }


@router.post(
    "",
    status_code=201,
    openapi_extra=upload_schema(CardInput),
    responses=upload_responses()
    | {200: {"model": AuthorCard, "description": "Replay"}},
)
async def create(
    request: Request, response: Response, db: Database, actor: Actor
) -> AuthorCard:
    await run_in_threadpool(db.rollback)

    def submit(content_types: list[str], body: bytes):
        form, photo = prepare_form(content_types, body)
        return create_card(
            db, actor, form, photo, lambda: authenticated(request, response, db)
        )

    view, response.status_code = await upload(request, submit)
    return view


@router.post(
    "/{card_id}/resubmit",
    openapi_extra=upload_schema(ResubmissionInput, photo_required=False),
    responses=upload_responses(),
)
async def resubmit(
    card_id: RecordId, request: Request, response: Response, db: Database, actor: Actor
) -> AuthorCard:
    try:
        await run_in_threadpool(db.rollback)
    except SQLAlchemyError:
        raise HTTPException(503, "unavailable") from None

    def submit(content_types: list[str], body: bytes):
        form, photo = prepare_resubmission(content_types, body)
        return resubmit_card(
            db,
            actor,
            card_id,
            form,
            photo,
            lambda: authenticated(request, response, db),
        )

    return await upload(request, submit)
