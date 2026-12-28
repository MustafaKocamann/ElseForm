from fastapi import APIRouter

from app.auth import Actor, Database, Reviewer
from app.routers.cards import auth_parameters
from app.schemas import (
    AuthorCard,
    CloseInput,
    DecisionInput,
    Page,
    PendingCard,
    RecordId,
    ReviewView,
    ValidationResponse,
)
from app.services import reviews

router = APIRouter(prefix="/api")

WRITE_PARAMETERS = {"parameters": auth_parameters(write=True)}
WRITE_RESPONSES: dict[int | str, dict] = {
    401: {"description": "Authentication failed"},
    403: {"description": "Origin, CSRF, role or ownership check failed"},
    404: {"description": "Card unavailable"},
    409: {"description": "Card status changed"},
    422: {"model": ValidationResponse},
    503: {"description": "Unavailable"},
}


@router.get(
    "/reviews/pending",
    openapi_extra={"parameters": auth_parameters(write=False)},
    responses={
        401: {"description": "Authentication required"},
        403: {"description": "Reviewer role required"},
    },
)
def pending(
    db: Database, actor: Reviewer, cursor: str | None = None
) -> Page[PendingCard]:
    return reviews.pending(db, actor, cursor)


@router.post(
    "/cards/{card_id}/reviews",
    openapi_extra=WRITE_PARAMETERS,
    responses=WRITE_RESPONSES,
)
def decide(
    card_id: RecordId, body: DecisionInput, db: Database, actor: Reviewer
) -> ReviewView:
    return reviews.decide(db, actor, card_id, body)


@router.post(
    "/cards/{card_id}/archive",
    openapi_extra=WRITE_PARAMETERS,
    responses=WRITE_RESPONSES,
)
def archive(card_id: RecordId, db: Database, actor: Actor) -> AuthorCard:
    return reviews.archive(db, actor, card_id)


@router.post(
    "/cards/{card_id}/close",
    openapi_extra=WRITE_PARAMETERS,
    responses=WRITE_RESPONSES,
)
def close(
    card_id: RecordId, body: CloseInput, db: Database, actor: Reviewer
) -> ReviewView:
    return reviews.close(db, actor, card_id, body.reason)
