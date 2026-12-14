from fastapi import APIRouter

from app.auth import Actor, Database
from app.schemas import TrialInput, TrialView
from app.services.trials import submit

router = APIRouter(prefix="/api/cards")


@router.post("/{card_id}/trials")
def create(card_id: int, body: TrialInput, db: Database, actor: Actor) -> TrialView:
    return submit(db, actor, card_id, body)
