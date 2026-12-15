from datetime import UTC, datetime, timedelta
from secrets import token_urlsafe

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import delete, select

from app.auth import COOKIE, Database, digest, origin, same_origin
from app.models import Invite, Login, User
from app.schemas import Acceptance, Identity, InviteNameError, ValidationResponse

router = APIRouter(prefix="/api/invites")


@router.post(
    "/accept",
    dependencies=[Depends(same_origin)],
    responses={422: {"model": ValidationResponse | InviteNameError}},
)
def accept(
    body: Acceptance, request: Request, response: Response, db: Database
) -> Identity:
    invite = db.scalar(
        select(Invite).where(Invite.digest == digest(body.token)).with_for_update()
    )
    now = datetime.now(UTC)
    if invite is None or invite.used_at or invite.expires_at <= now:
        raise HTTPException(410)
    if invite.user_id is None:
        if not body.name or "\0" in body.name:
            raise HTTPException(422)
        user = User(name=body.name)
        db.add(user)
        db.flush()
        invite.user_id = user.id
    else:
        user = db.get_one(User, invite.user_id)
    invite.used_at = now
    previous = request.cookies.get(COOKIE)
    if previous:
        db.execute(delete(Login).where(Login.digest == digest(previous)))
    token = token_urlsafe()
    csrf = token_urlsafe()
    db.add(
        Login(
            digest=digest(token),
            user_id=user.id,
            csrf=csrf,
            expires_at=now + timedelta(days=1),
        )
    )
    db.commit()
    response.set_cookie(
        COOKIE,
        token,
        httponly=True,
        samesite="strict",
        secure=origin().startswith("https://"),
    )
    return Identity(id=user.id, name=user.name, csrf=csrf)
