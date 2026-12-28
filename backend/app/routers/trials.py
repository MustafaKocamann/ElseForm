from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from starlette.concurrency import run_in_threadpool

from app.auth import Actor, Database, authenticated
from app.models import Card, Trial
from app.routers.card_form import prepare_trial_form, upload
from app.routers.cards import (
    PhotoResponse,
    auth_parameters,
    upload_responses,
    upload_schema,
)
from app.schemas import (
    RecordId,
    TrialInput,
    TrialPhotoInput,
    TrialView,
    ValidationResponse,
)
from app.services import images
from app.services.cards import readable
from app.services.trials import submit

router = APIRouter(prefix="/api/cards")


@router.post(
    "/{card_id}/trials",
    openapi_extra={"parameters": auth_parameters(write=True)},
    responses={
        401: {"description": "Authentication failed"},
        403: {"description": "Origin or CSRF missing or invalid"},
        404: {"description": "Card unavailable"},
        409: {"description": "Request conflict"},
        422: {"model": ValidationResponse},
        503: {"description": "Unavailable"},
    },
)
def create(
    card_id: RecordId,
    body: TrialInput,
    request: Request,
    response: Response,
    db: Database,
    actor: Actor,
) -> TrialView:
    return submit(
        db, actor, card_id, body, None, lambda: authenticated(request, response, db)
    )


@router.post(
    "/{card_id}/trials/with-photo",
    openapi_extra=upload_schema(TrialPhotoInput),
    responses=upload_responses(),
)
async def create_with_photo(
    card_id: RecordId, request: Request, response: Response, db: Database, actor: Actor
) -> TrialView:
    try:
        await run_in_threadpool(db.rollback)
    except SQLAlchemyError:
        raise HTTPException(503, "unavailable") from None

    def process(content_types: list[str], body: bytes):
        form, photo = prepare_trial_form(content_types, body)
        return submit(
            db,
            actor,
            card_id,
            form,
            photo,
            lambda: authenticated(request, response, db),
        )

    return await upload(request, process)


@router.get(
    "/{card_id}/trials/{trial_id}/photo",
    response_class=StreamingResponse,
    openapi_extra={"parameters": auth_parameters(write=False)},
    responses={
        200: {
            "content": {
                "image/webp": {"schema": {"type": "string", "format": "binary"}}
            }
        },
        401: {"description": "Authentication required"},
        404: {"description": "Photo unavailable"},
        422: {"model": ValidationResponse},
        503: {"description": "Unavailable"},
    },
)
def photo(
    card_id: RecordId, trial_id: RecordId, request: Request, db: Database, actor: Actor
) -> PhotoResponse:
    try:
        key = db.scalar(
            select(Trial.photo_key)
            .join(Card, Card.id == Trial.card_id)
            .where(
                Card.id == card_id,
                readable(actor, request.state.reviewer),
                Trial.id == trial_id,
                Trial.photo_key.is_not(None),
            )
        )
        db.rollback()
        if key is None:
            raise HTTPException(404)
        return PhotoResponse(images.open_photo(key))
    except images.MissingPhoto:
        raise HTTPException(404) from None
    except (SQLAlchemyError, images.StorageError):
        raise HTTPException(503, "unavailable") from None
