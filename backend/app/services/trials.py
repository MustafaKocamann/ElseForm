from collections.abc import Callable
from contextlib import closing, nullcontext

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models import Card, Trial, User
from app.schemas import TrialInput, TrialPhotoInput, TrialView
from app.services import images
from app.services.cards import rollback_photo, trial_view


def submit(
    db: Session,
    actor: int,
    card_id: int,
    body: TrialInput,
    photo: images.Prepared | None,
    authenticate: Callable[[], int],
) -> TrialView:
    if isinstance(body, TrialPhotoInput) != (photo is not None):
        raise ValueError("Expected matching trial fields and attachment")
    alt = body.photo_alt if isinstance(body, TrialPhotoInput) else None
    equivalent = body.photo_equivalent if isinstance(body, TrialPhotoInput) else None
    digest = photo.digest if photo else None

    def view(row: Trial, card: Card) -> TrialView:
        return trial_view(row, db.get_one(User, actor).name, card)

    def lookup(*, recheck: bool) -> tuple[Card, TrialView | None]:
        if recheck and authenticate() != actor:
            raise HTTPException(401)
        card = db.scalar(
            select(Card)
            .where(Card.id == card_id, Card.status.in_(("published", "archived")))
            .with_for_update(read=True)
        )
        if card is None:
            raise HTTPException(404)
        row = db.scalar(
            select(Trial).where(
                Trial.user_id == actor, Trial.request_id == body.request_id
            )
        )
        # An archived card only confirms a trial that this user saved on it.
        if card.status == "archived" and (row is None or row.card_id != card_id):
            raise HTTPException(404)
        if row is None:
            return card, None
        if (
            row.card_id != card_id
            or row.outcome != body.outcome
            or row.note != body.note
            or (row.photo_key is not None) != (photo is not None)
            or row.photo_equivalent != equivalent
            or row.photo_alt != alt
            or row.photo_sha256 != digest
        ):
            raise HTTPException(409)
        return card, view(row, card)

    try:
        try:
            card, replay = lookup(recheck=photo is not None)
            if replay is not None:
                return replay
            handle = closing(images.store(db, photo)) if photo else nullcontext()
        except (SQLAlchemyError, images.StorageError, HTTPException):
            db.rollback()
            raise

        with handle as created:
            result = None
            try:
                statement = (
                    insert(Trial)
                    .values(
                        user_id=actor,
                        card_id=card.id,
                        request_id=body.request_id,
                        outcome=body.outcome,
                        note=body.note,
                        photo_key=created.key_for(db) if created else None,
                        photo_alt=alt,
                        photo_equivalent=equivalent,
                        photo_sha256=digest,
                    )
                    .on_conflict_do_nothing(
                        index_elements=[Trial.user_id, Trial.request_id]
                    )
                    .returning(Trial)
                )
                row = db.scalar(statement)
                if row is not None:
                    result = view(row, card)
            finally:
                # Both an insert race and a failed view leave the file unbound.
                if result is None:
                    if created is not None:
                        rollback_photo(db, created)
                    else:
                        db.rollback()
            if result is not None:
                # After commit starts, only maintenance may remove an uncertain file.
                db.commit()
                return result

        _, winner = lookup(recheck=True)
        if winner is None:
            raise images.StorageError
        return winner
    except (SQLAlchemyError, images.StorageError):
        raise HTTPException(503, "unavailable") from None
