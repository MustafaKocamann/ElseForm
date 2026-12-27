from argparse import ArgumentParser
from collections.abc import Sequence

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.database import open_engine
from app.models import User


def main(arguments: Sequence[str] | None = None) -> None:
    parser = ArgumentParser(prog="python -m app.reviewers")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("list")
    for name in ("grant", "revoke"):
        commands.add_parser(name).add_argument("user_id", type=int)
    options = parser.parse_args(arguments)
    with Session(open_engine()) as db:
        if options.command == "list":
            for user in db.scalars(select(User).order_by(User.id)):
                # Names come from users. Escape line breaks and control characters.
                print(user.id, user.role, repr(user.name), sep="\t")
            return
        role = "reviewer" if options.command == "grant" else "participant"
        changed = db.scalar(
            update(User)
            .where(User.id == options.user_id)
            .values(role=role)
            .returning(User.id)
        )
        if changed is None:
            raise SystemExit("Kullanıcı bulunamadı.")
        db.commit()


if __name__ == "__main__":
    main()
