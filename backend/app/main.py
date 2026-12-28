from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exception_handlers import (
    http_exception_handler,
    request_validation_exception_handler,
)
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.database import open_engine
from app.routers import bookmarks, cards, invites, pilot, reviews, trials
from app.schemas import (
    UNSTORABLE,
    CardInput,
    DecisionInput,
    ResubmissionInput,
    TrialPhotoInput,
    ValidationResponse,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    engine = open_engine()
    try:
        yield {"engine": engine}
    finally:
        engine.dispose()


app = FastAPI(title="ElseForm", lifespan=lifespan)
app.include_router(invites.router)
app.include_router(cards.router)
app.include_router(cards.mine)
app.include_router(bookmarks.router)
app.include_router(trials.router)
app.include_router(reviews.router)
app.include_router(pilot.router)


VALIDATION_FIELDS = {
    cards.create: {("body", name): name for name in (*CardInput.model_fields, "photo")},
    cards.resubmit: {
        ("body", name): name for name in (*ResubmissionInput.model_fields, "photo")
    }
    | {("path", "card_id"): "card_id"},
    trials.create: {
        ("body", "note"): "note",
        ("body", "outcome"): "outcome",
        ("body", "request_id"): "request_id",
        ("path", "card_id"): "card_id",
    },
    trials.create_with_photo: {
        ("body", name): name for name in (*TrialPhotoInput.model_fields, "photo")
    }
    | {("path", "card_id"): "card_id"},
    trials.photo: {("path", "card_id"): "card_id"},
    reviews.pending: {},
    reviews.decide: {("body", name): name for name in DecisionInput.model_fields}
    | {("path", "card_id"): "card_id"},
    reviews.archive: {("path", "card_id"): "card_id"},
    reviews.close: {("body", "reason"): "reason", ("path", "card_id"): "card_id"},
    pilot.view: {("path", "card_id"): "card_id"},
    invites.accept: {("body", "token"): "token", ("body", "name"): "name"},
}
VALIDATION_CODES = {
    "missing": "required",
    "string_too_short": "too_short",
    "string_too_long": "too_long",
}


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    if any(error["type"] == UNSTORABLE for error in exc.errors()):
        return await http_exception_handler(request, HTTPException(404))
    fields = VALIDATION_FIELDS.get(request.scope["endpoint"])
    if fields is None:
        return await request_validation_exception_handler(request, exc)
    issues = []
    for error in exc.errors():
        field = fields.get(tuple(error["loc"]))
        code = VALIDATION_CODES.get(error["type"], "invalid") if field else "invalid"
        issues.append({"field": field or "request", "code": code})
    response = ValidationResponse.model_validate({"detail": issues})
    return JSONResponse(status_code=422, content=response.model_dump())


@app.middleware("http")
async def private_responses(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.get("/api/health", responses={503: {"description": "Database unavailable"}})
def health(request: Request) -> dict[str, str]:
    try:
        with request.state.engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="unavailable") from exc
    return {"status": "ok"}
