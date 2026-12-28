from fastapi import APIRouter

from app.auth import Actor, Database
from app.routers.cards import auth_parameters
from app.schemas import RecordId, ValidationResponse, ViewState
from app.services.pilot import record_view

router = APIRouter(prefix="/api/me/pilot")


@router.put(
    "/views/{card_id}",
    openapi_extra={"parameters": auth_parameters(write=True)},
    responses={
        401: {"description": "Authentication failed"},
        403: {"description": "Origin or CSRF missing or invalid"},
        404: {"description": "Opening does not count"},
        422: {"model": ValidationResponse},
    },
)
def view(card_id: RecordId, db: Database, actor: Actor) -> ViewState:
    record_view(db, actor, card_id)
    return ViewState(is_viewed=True)
