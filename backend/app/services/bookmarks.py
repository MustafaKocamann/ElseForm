from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Bookmark
from app.services.cards import published


def set_bookmark(db: Session, actor: int, card_id: int, saved: bool):
    published(db, card_id, lock=True)
    if saved:
        db.execute(
            insert(Bookmark)
            .values(user_id=actor, card_id=card_id)
            .on_conflict_do_nothing(index_elements=["user_id", "card_id"])
        )
    else:
        db.execute(
            delete(Bookmark).where(
                Bookmark.user_id == actor, Bookmark.card_id == card_id
            )
        )
    db.commit()
    return {"is_saved": saved}
