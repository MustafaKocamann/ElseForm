import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import HTTPException
from seed import in_order, login
from sqlalchemy import event, func, select, text
from sqlalchemy.orm import Session
from test_archive import archive, close, published
from test_cards import member, new_trial
from test_validation_responses import check_error

from app.models import CardView, Pilot, PilotMember, User
from app.pilot import main
from app.services import pilot as service

VIEWS = "/api/me/pilot/views"


def start(db, *members, days_ago=1):
    pilot = Pilot(starts_at=datetime.now(UTC) - timedelta(days=days_ago))
    db.add(pilot)
    db.flush()
    db.add_all(PilotMember(pilot_id=pilot.id, user_id=user) for user in members)
    db.commit()
    return pilot.id


def views(db):
    db.expire_all()
    return {
        (row.pilot_id, row.user_id, row.card_id): row.first_viewed_at
        for row in db.scalars(select(CardView))
    }


def count_view(client, card):
    response = client.get(f"/api/cards/{card.id}")
    assert response.status_code == 200
    return response.json()["count_view"]


def open_card(client, card):
    return client.put(f"{VIEWS}/{card.id}")


def test_first_opening_is_stored_once_and_survives_archive_and_closure(client, db):
    author, reader, second = member(db), member(db), member(db)
    card, other = published(db, author), published(db, author)
    pilot = start(db, author, reader, second)
    login(client, db, reader)
    client.get("/api/cards")
    # Reading alone stores nothing, so the detail keeps asking for the opening.
    assert [count_view(client, card) for _ in range(2)] == [True, True]
    assert views(db) == {}

    before = datetime.now(UTC) - timedelta(minutes=1)
    response = open_card(client, card)
    assert response.status_code == 200 and response.json() == {"is_viewed": True}
    stored = views(db)
    assert list(stored) == [(pilot, reader, card.id)]
    assert before < stored[pilot, reader, card.id] < before + timedelta(minutes=2)
    assert count_view(client, card) is False
    assert count_view(client, other) is True

    def repeat():
        response = open_card(client, card)
        assert response.status_code == 200 and response.json() == {"is_viewed": True}
        assert views(db) == stored

    repeat()
    login(client, db, second)
    assert count_view(client, card) is True
    login(client, db, author)
    assert archive(client, card).status_code == 200
    # Only the member who opened the card in time gets the stored answer.
    login(client, db, second)
    assert open_card(client, card).status_code == 404
    login(client, db, reader)
    repeat()
    login(client, db, member(db, "reviewer"))
    assert close(client, card).status_code == 200
    login(client, db, reader)
    repeat()


@pytest.mark.parametrize(
    "case",
    [
        "no pilot",
        "before the start",
        "after the end",
        "own card",
        "reader is not a member",
        "author is not a member",
    ],
)
def test_opening_that_does_not_count_is_refused(client, db, case):
    author, reader, other = member(db), member(db), member(db)
    card = published(db, author)
    members = {
        "reader is not a member": [author, other],
        "author is not a member": [reader, other],
    }.get(case, [author, reader, other])
    if case != "no pilot":
        days = {"before the start": -1, "after the end": 15}.get(case, 1)
        start(db, *members, days_ago=days)
    login(client, db, author if case == "own card" else reader)
    assert count_view(client, card) is False
    assert open_card(client, card).status_code == 404
    assert views(db) == {}


@pytest.mark.parametrize("status", ["pending", "rejected", "archived", "closed"])
def test_card_that_is_not_published_cannot_be_opened_first(client, db, status):
    author, reader = member(db), member(db)
    card = published(db, author, status=status)
    db.add(new_trial(card, reader))
    start(db, author, reader)
    login(client, db, reader)
    # Trying a card earlier keeps its archive readable, but not countable.
    if status == "archived":
        assert count_view(client, card) is False
    assert open_card(client, card).status_code == 404
    assert client.put(f"{VIEWS}/999").status_code == 404
    assert views(db) == {}


# The last two do not fit the column of the card ID.
@pytest.mark.parametrize("other", [999, 2**31, -(2**31) - 1])
def test_a_stored_opening_answers_only_for_its_own_card(client, db, other):
    author, reader = member(db), member(db)
    card = published(db, author)
    pilot = start(db, author, reader)
    login(client, db, reader)
    assert open_card(client, card).status_code == 200
    assert client.put(f"{VIEWS}/{other}").status_code == 404
    assert list(views(db)) == [(pilot, reader, card.id)]


def test_each_pilot_stores_its_own_first_opening(client, db):
    author, reader = member(db), member(db)
    card = published(db, author)
    ended = start(db, author, reader, days_ago=20)
    first = datetime.now(UTC) - timedelta(days=19)
    db.add(
        CardView(pilot_id=ended, user_id=reader, card_id=card.id, first_viewed_at=first)
    )
    db.commit()
    login(client, db, reader)
    # An opening from an ended pilot does not answer for a new request.
    assert open_card(client, card).status_code == 404

    current = start(db, author, reader)
    assert count_view(client, card) is True
    assert open_card(client, card).status_code == 200
    stored = views(db)
    assert set(stored) == {(ended, reader, card.id), (current, reader, card.id)}
    assert stored[ended, reader, card.id] == first


LENGTH = timedelta(hours=336)
MOMENT = timedelta(microseconds=1)


@pytest.mark.parametrize(
    ("age", "counts"),
    [
        (timedelta(0), True),
        (-MOMENT, False),
        (LENGTH - MOMENT, True),
        (LENGTH, False),
    ],
)
def test_start_counts_and_the_end_does_not(db, age, counts):
    author, reader = member(db), member(db)
    card = published(db, author)
    # The database time stays the same until this transaction ends.
    now = db.scalars(select(func.now())).one().astimezone(UTC)
    # The clocks change during these 14 days, which must not move the end.
    change, back = ((now - timedelta(days=d)).timetuple().tm_yday for d in (7, 180))
    zone = f"AAA0BBB,J{min(change, 365)},J{min(back, 365)}"
    db.execute(select(func.set_config("TimeZone", zone, True)))
    pilot = Pilot(starts_at=now - age)
    db.add(pilot)
    db.flush()
    db.add_all(PilotMember(pilot_id=pilot.id, user_id=u) for u in (author, reader))
    db.flush()
    assert service.count_view(db, reader, card.id) is counts
    if counts:
        service.record_view(db, reader, card.id)
        assert views(db) == {(pilot.id, reader, card.id): now}
    else:
        with pytest.raises(HTTPException) as refused:
            service.record_view(db, reader, card.id)
        assert refused.value.status_code == 404
        assert views(db) == {}


def test_opening_requires_a_session_and_csrf(client, db):
    author, reader = member(db), member(db)
    card = published(db, author)
    start(db, author, reader)
    assert open_card(client, card).status_code == 401
    login(client, db, reader)
    token = client.headers.pop("x-csrf-token")
    assert open_card(client, card).status_code == 403
    client.headers["x-csrf-token"] = token
    wrong = client.put(f"{VIEWS}/{card.id}", headers={"origin": "http://other.invalid"})
    assert wrong.status_code == 403
    check_error(client.put(f"{VIEWS}/private"), {"card_id": "invalid"}, "private")
    assert views(db) == {}


def test_simultaneous_openings_store_one_row(client, db):
    author, reader = member(db), member(db)
    card = published(db, author)
    pilot = start(db, author, reader)
    login(client, db, reader)

    def send():
        return open_card(client, card)

    results = in_order(db, card.id, send, send)
    assert [response.status_code for response in results] == [200, 200]
    assert [response.json() for response in results] == [{"is_viewed": True}] * 2
    assert list(views(db)) == [(pilot, reader, card.id)]


def test_opening_route_contract(client):
    schema = client.get("/openapi.json").json()
    operation = schema["paths"][VIEWS + "/{card_id}"]["put"]
    responses = operation["responses"]
    assert set(responses) == {"200", "401", "403", "404", "422"}
    assert responses["422"]["content"]["application/json"]["schema"] == {
        "$ref": "#/components/schemas/ValidationResponse"
    }
    required = {(p["in"], p["name"]) for p in operation["parameters"] if p["required"]}
    assert required == {
        ("cookie", "elseform"),
        ("header", "Origin"),
        ("header", "X-CSRF-Token"),
        ("path", "card_id"),
    }


def members(db):
    db.expire_all()
    return [
        (row.pilot_id, row.user_id)
        for row in db.scalars(
            select(PilotMember).order_by(PilotMember.pilot_id, PilotMember.user_id)
        )
    ]


def preview(capsys, *arguments):
    capsys.readouterr()
    main(["start", *arguments])
    lines = capsys.readouterr().out.splitlines()
    match = re.fullmatch(r"Kod: ([0-9a-f]{8})", lines[-1])
    assert match
    return lines[:-1], match[1]


def refused(*arguments):
    with pytest.raises(SystemExit) as stopped:
        main(["start", *arguments])
    assert stopped.value.code not in (0, None)


def clock(db):
    return db.scalars(select(func.clock_timestamp())).one()


def test_confirmed_start_saves_exactly_the_previewed_members(db, capsys):
    db.add_all([User(name="Test"), User(name="Ece\n9\treviewer", role="reviewer")])
    db.commit()
    db.add(User(name="Aslı"))
    db.commit()
    lines, code = preview(capsys, "--exclude", "1")
    # A name cannot forge another row in the operator's terminal.
    assert lines == [
        "2\treviewer\t'Ece\\n9\\treviewer'",
        "3\tparticipant\t'Aslı'",
        "Toplam: 2",
    ]
    assert db.scalars(select(Pilot)).all() == [] and members(db) == []

    before = clock(db)
    main(["start", "--exclude", "1", "--confirm", code])
    after = clock(db)
    pilot = db.scalars(select(Pilot)).one()
    assert before < pilot.starts_at < after
    assert members(db) == [(pilot.id, 2), (pilot.id, 3)]


def test_a_repeated_exclude_option_leaves_out_everyone_named(db, capsys):
    db.add_all(User(name=name) for name in "ABC")
    db.commit()
    lines, _ = preview(capsys, "--exclude", "1", "--exclude", "3")
    assert lines == ["2\tparticipant\t'B'", "Toplam: 1"]


def test_start_refuses_a_list_that_differs_from_the_preview(db, capsys):
    db.add_all(User(name=name) for name in "ABC")
    db.commit()
    _, code = preview(capsys, "--exclude", "1")
    # The total is the same, but another person would be left out.
    refused("--exclude", "2", "--confirm", code)
    refused("--confirm", code)
    refused("--exclude", "999")
    refused("--exclude", "1", "999", "--confirm", code)
    db.add(User(name="D"))
    db.commit()
    refused("--exclude", "1", "--confirm", code)
    assert db.scalars(select(Pilot)).all() == [] and members(db) == []


def test_only_one_pilot_is_open_at_a_time(db, capsys):
    db.add(User(name="A"))
    db.commit()
    ended = start(db, 1, days_ago=15)
    _, code = preview(capsys)
    main(["start", "--confirm", code])
    current = db.scalars(select(Pilot.id).where(Pilot.id != ended)).one()
    refused()
    refused("--confirm", code)
    assert members(db) == [(ended, 1), (current, 1)]


def test_simultaneous_starts_open_one_pilot(db, capsys):
    db.add(User(name="A"))
    db.commit()
    _, code = preview(capsys)
    engine = db.get_bind()
    waiting = text(
        "SELECT count(*) FROM pg_stat_activity "
        "WHERE datname = current_database() AND wait_event_type = 'Lock'"
    )

    def run():
        try:
            main(["start", "--confirm", code])
        except SystemExit:
            return "refused"
        return "started"

    with (
        ThreadPoolExecutor(2) as pool,
        Session(engine) as gate,
        Session(engine) as observer,
    ):
        gate.execute(text("LOCK TABLE pilots IN SHARE ROW EXCLUSIVE MODE"))
        jobs = [pool.submit(run) for _ in range(2)]
        deadline = time.monotonic() + 10
        while observer.scalar(waiting) != 2 and time.monotonic() < deadline:
            observer.rollback()
            time.sleep(0.02)
        queued = observer.scalar(waiting)
        gate.rollback()
        results = sorted(job.result(20) for job in jobs)
    assert queued == 2
    assert results == ["refused", "started"]
    assert len(members(db)) == 1


START = datetime(2026, 1, 5, 10, tzinfo=UTC)
END = datetime(2026, 1, 19, 10, tzinfo=UTC)


def fixed_pilot(db, *users, starts_at=START):
    pilot = Pilot(starts_at=starts_at)
    db.add(pilot)
    db.flush()
    db.add_all(PilotMember(pilot_id=pilot.id, user_id=user) for user in users)
    db.commit()
    return pilot.id


def opened(db, pilot, user, card, at=START):
    db.add(CardView(pilot_id=pilot, user_id=user, card_id=card.id, first_viewed_at=at))


def result(db):
    db.commit()
    report = service.report(db)
    assert report is not None
    db.rollback()
    return report


def counts(db):
    report = result(db)
    return report.active, report.triers, report.cards


@pytest.mark.parametrize(
    ("active", "triers", "tried", "met"),
    [
        (30, 10, 5, [True, True, True]),
        (29, 10, 5, [False, True, True]),
        (30, 9, 5, [True, False, True]),
        (30, 10, 4, [True, True, False]),
        (30, 10, 1, [True, True, False]),
    ],
)
def test_each_target_is_judged_alone(db, capsys, active, triers, tried, met):
    author = member(db)
    readers = [member(db) for _ in range(active)]
    cards = [published(db, author) for _ in range(tried)]
    pilot = fixed_pilot(db, author, *readers)
    for index, reader in enumerate(readers):
        card = cards[index % tried]
        opened(db, pilot, reader, card)
        if index < triers:
            # A second trial of the same card must not raise any count.
            db.add_all(new_trial(card, reader, created_at=START) for _ in range(2))
    assert counts(db) == (active, triers, tried)
    capsys.readouterr()
    main(["report"])
    lines = capsys.readouterr().out.splitlines()
    assert "Durum: Kesin" in lines
    targets = [line for line in lines if "hedef" in line]
    assert [line.endswith("· karşılandı") for line in targets] == met
    assert f"en az {active}," in targets[0]


@pytest.mark.parametrize(
    ("at", "valid"),
    [
        (START - MOMENT, False),
        (START, True),
        (END - MOMENT, True),
        (END, False),
    ],
)
def test_trial_time_must_be_inside_the_pilot(db, at, valid):
    author, reader = member(db), member(db)
    card = published(db, author)
    pilot = fixed_pilot(db, author, reader)
    opened(db, pilot, reader, card)
    db.add(new_trial(card, reader, created_at=at))
    assert counts(db) == ((1, 1, 1) if valid else (1, 0, 0))
    # A trial outside the pilot does not need an opening either.
    db.delete(db.scalars(select(CardView)).one())
    assert result(db).missing == ([(reader, card.id)] if valid else [])


def test_report_ignores_own_cards_and_people_outside_the_pilot(db):
    author, reader, guest = member(db), member(db), member(db)
    card, foreign = published(db, author), published(db, guest)
    # Membership in an earlier pilot does not carry over.
    fixed_pilot(db, author, reader, guest, starts_at=START - timedelta(days=30))
    pilot = fixed_pilot(db, author, reader)
    opened(db, pilot, reader, card)
    for row, user in ((card, author), (card, guest), (foreign, reader)):
        db.add(new_trial(row, user, created_at=START))
    report = result(db)
    assert (report.active, report.triers, report.cards) == (1, 0, 0)
    assert report.missing == [] and report.conversion == 0


@pytest.mark.parametrize("status", ["archived", "closed"])
def test_later_archive_or_closure_keeps_the_counts(db, status):
    author, reader = member(db), member(db)
    card = published(db, author)
    pilot = fixed_pilot(db, author, reader)
    opened(db, pilot, reader, card)
    db.add(new_trial(card, reader, created_at=START))
    before = result(db)
    assert (before.active, before.triers, before.cards) == (1, 1, 1)
    card.status = status
    assert result(db) == before


def test_missing_openings_keep_the_report_unconfirmed(db, capsys):
    author, active, silent = member(db), member(db), member(db)
    first, second = published(db, author), published(db, author)
    pilot = fixed_pilot(db, author, active, silent)
    opened(db, pilot, active, first)
    db.add_all(
        new_trial(card, user, created_at=START)
        for card, user in ((second, active), (second, active), (first, silent))
    )
    report = result(db)
    # Without any opening a person is not active, so their trial adds no card.
    assert (report.active, report.triers, report.cards) == (1, 1, 1)
    assert report.missing == [(active, second.id), (silent, first.id)]
    capsys.readouterr()
    main(["report"])
    lines = capsys.readouterr().out.splitlines()
    assert "Durum: Kesinleşmedi" in lines
    assert lines[-3:] == [
        "Eksik görüntüleme: 2",
        f"kullanıcı {active}\tkart {second.id}",
        f"kullanıcı {silent}\tkart {first.id}",
    ]


def test_report_covers_the_latest_pilot_and_its_state(db, capsys):
    with pytest.raises(SystemExit) as stopped:
        main(["report"])
    assert stopped.value.code not in (0, None)

    author, *readers = (member(db) for _ in range(4))
    card = published(db, author)
    # The open pilot is saved first, so its ID cannot decide which one is latest.
    current = start(db, author, *readers)
    ended = fixed_pilot(db, author, *readers)
    opened(db, ended, readers[0], card)

    def printed():
        db.commit()
        capsys.readouterr()
        main(["report"])
        return capsys.readouterr().out.splitlines()

    lines = printed()
    assert "Durum: Ara sonuç" in lines
    assert "Dönüşüm: hesaplanmadı" in lines
    assert len([line for line in lines if "hedef" in line]) == 3

    now = datetime.now(UTC)
    for reader in readers:
        opened(db, current, reader, card, now)
    db.add(new_trial(card, readers[0], created_at=now))
    lines = printed()
    assert "Durum: Ara sonuç" in lines
    assert "Dönüşüm: %33,3" in lines
    assert lines[-1] == "Eksik görüntüleme: yok"


def test_opening_saved_during_the_report_is_not_missing(db):
    author, reader = member(db), member(db)
    card = published(db, author)
    pilot = fixed_pilot(db, author, reader)
    db.add(new_trial(card, reader, created_at=START))
    db.commit()
    engine = db.get_bind()
    saved = []

    def save(conn, cursor, statement, *rest):
        if "FROM trials" in statement and not saved:
            saved.append(True)
            with Session(engine) as other:
                opened(other, pilot, reader, card)
                other.commit()

    event.listen(engine, "after_cursor_execute", save)
    try:
        report = service.report(db)
    finally:
        event.remove(engine, "after_cursor_execute", save)
    assert saved and report is not None
    assert report.missing == [] and report.active == 1
