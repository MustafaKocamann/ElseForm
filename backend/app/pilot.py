from argparse import ArgumentParser
from collections.abc import Sequence
from datetime import UTC, datetime
from hashlib import sha256

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.database import open_engine
from app.models import Pilot, PilotMember, User
from app.services.pilot import ENDS_AT, report
from app.services.reviews import now


def start(db: Session, excluded: set[int], confirmed: str | None) -> None:
    db.execute(text("LOCK TABLE pilots IN SHARE ROW EXCLUSIVE MODE"))
    # The transaction time is earlier than a pilot that opened during the wait.
    stamp = now(db)
    if db.scalar(select(Pilot.id).where(ENDS_AT > stamp).limit(1)) is not None:
        raise SystemExit("Açık bir pilot var.")
    users = db.scalars(select(User).order_by(User.id)).all()
    if unknown := excluded - {user.id for user in users}:
        raise SystemExit(
            f"Kullanıcı bulunamadı: {', '.join(map(str, sorted(unknown)))}"
        )
    members = [user for user in users if user.id not in excluded]
    listed = ",".join(str(user.id) for user in members)
    code = sha256(listed.encode()).hexdigest()[:8]
    if confirmed is None:
        for user in members:
            # Names come from users. Escape line breaks and control characters.
            print(user.id, user.role, repr(user.name), sep="\t")
        print(f"Toplam: {len(members)}")
        print(f"Kod: {code}")
        return
    if confirmed != code:
        raise SystemExit("Kod üye listesiyle uyuşmuyor. Önizlemeyi yeniden çalıştır.")
    pilot = Pilot(starts_at=stamp)
    db.add(pilot)
    db.flush()
    db.add_all(PilotMember(pilot_id=pilot.id, user_id=user.id) for user in members)
    db.commit()
    print(f"Pilot başladı: {shown(stamp)}, {len(members)} üye")


def shown(time: datetime) -> str:
    return time.astimezone(UTC).strftime("%Y-%m-%d %H:%M:%S UTC")


def print_report(db: Session) -> None:
    result = report(db)
    if result is None:
        raise SystemExit("Pilot bulunamadı.")
    if not result.ended:
        state = "Ara sonuç"
    else:
        state = "Kesinleşmedi" if result.missing else "Kesin"
    print(f"Pilot: {shown(result.starts_at)} – {shown(result.ends_at)}")
    print(f"Durum: {state}")
    # Someone whose every opening request failed cannot be seen here.
    for label, value, count, target in (
        ("Aktif kullanıcı", f"en az {result.active}", result.active, 30),
        ("Benzersiz deneyen", result.triers, result.triers, 10),
        ("Denenen kart", result.cards, result.cards, 5),
    ):
        met = "karşılandı" if count >= target else "karşılanmadı"
        print(f"{label}: {value}, hedef {target} · {met}")
    if result.conversion is None:
        print("Dönüşüm: hesaplanmadı")
    else:
        print(f"Dönüşüm: %{result.conversion:.1f}".replace(".", ","))
    print(f"Eksik görüntüleme: {len(result.missing) or 'yok'}")
    for user, card in result.missing:
        print(f"kullanıcı {user}", f"kart {card}", sep="\t")


def main(arguments: Sequence[str] | None = None) -> None:
    parser = ArgumentParser(prog="python -m app.pilot")
    commands = parser.add_subparsers(dest="command", required=True)
    starting = commands.add_parser("start")
    starting.add_argument("--exclude", type=int, nargs="+", action="extend", default=[])
    starting.add_argument("--confirm")
    commands.add_parser("report")
    options = parser.parse_args(arguments)
    with Session(open_engine()) as db:
        if options.command == "start":
            start(db, set(options.exclude), options.confirm)
        else:
            print_report(db)


if __name__ == "__main__":
    main()
