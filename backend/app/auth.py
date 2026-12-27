import os
from datetime import UTC, datetime
from hashlib import sha256
from secrets import compare_digest
from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Login, User

COOKIE = "elseform"


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def origin() -> str:
    return os.getenv("WEB_ORIGIN", "http://127.0.0.1:3000")


def same_origin(request: Request):
    if request.headers.get("origin") != origin():
        raise HTTPException(403)


def connection(request: Request):
    with Session(request.state.engine, expire_on_commit=False) as db:
        yield db


Database = Annotated[Session, Depends(connection)]


def authenticated(request: Request, response: Response, db: Database) -> int:
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401)
    row = db.execute(
        select(Login, User.role)
        .join(User)
        .where(Login.digest == digest(token), Login.expires_at > datetime.now(UTC))
    ).one_or_none()
    if row is None:
        raise HTTPException(401)
    login, role = row
    csrf = request.headers.get("x-csrf-token")
    if request.method != "GET":
        same_origin(request)
        if not csrf:
            raise HTTPException(403)
    if csrf is not None and not compare_digest(csrf.encode(), login.csrf.encode()):
        raise HTTPException(401)
    response.headers["X-CSRF-Token"] = login.csrf
    request.state.reviewer = role == "reviewer"
    if request.state.reviewer:
        response.headers["X-Reviewer"] = "1"
    return login.user_id


Actor = Annotated[int, Depends(authenticated)]


def reviewing(request: Request, actor: Actor) -> int:
    if not request.state.reviewer:
        raise HTTPException(403)
    return actor


Reviewer = Annotated[int, Depends(reviewing)]
