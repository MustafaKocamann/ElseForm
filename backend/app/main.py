from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.database import open_engine
from app.routers import bookmarks, cards, invites, trials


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
app.include_router(bookmarks.router)
app.include_router(trials.router)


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
