from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Trial, User
from app.schemas import TrialInput, TrialView
from app.services.cards import published, trial_view


def submit(db: Session, actor: int, card_id: int, body: TrialInput) -> TrialView:
    card = published(db, card_id, lock=True)
    statement = (
        insert(Trial)
        .values(user_id=actor, card_id=card.id, **body.model_dump())
        .on_conflict_do_nothing(index_elements=["user_id", "request_id"])
        .returning(Trial)
    )
    row = db.scalar(statement)
    if row is None:
        row = db.scalars(
            select(Trial).where(
                Trial.user_id == actor, Trial.request_id == body.request_id
            )
        ).one()
        if (
            row.card_id != card_id
            or row.outcome != body.outcome
            or row.note != body.note
        ):
            raise HTTPException(409)
    result = trial_view(row, db.get_one(User, actor).name, card)
    db.commit()
    return result
