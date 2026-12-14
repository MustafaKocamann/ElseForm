import os
from datetime import UTC, datetime
from hashlib import sha256
from secrets import compare_digest
from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Login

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
    login = db.scalar(
        select(Login).where(
            Login.digest == digest(token), Login.expires_at > datetime.now(UTC)
        )
    )
    if login is None:
        raise HTTPException(401)
    csrf = request.headers.get("x-csrf-token")
    if request.method != "GET":
        same_origin(request)
        if not csrf:
            raise HTTPException(403)
    if csrf is not None and not compare_digest(csrf.encode(), login.csrf.encode()):
        raise HTTPException(401)
    response.headers["X-CSRF-Token"] = login.csrf
    return login.user_id


Actor = Annotated[int, Depends(authenticated)]
