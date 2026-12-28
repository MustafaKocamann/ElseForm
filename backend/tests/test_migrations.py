from datetime import UTC, datetime
from secrets import token_hex

import pytest
from alembic import command
from alembic.config import Config
from seed import issue, pilot_member, seed_cards
from sqlalchemy import create_engine, func, inspect, select
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.orm import Session

from app.models import Base, Bookmark, Card, CardView, Login, Pilot, Review, User


def test_upgrade_initializes_an_empty_postgres_database(database):
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    command.current(config, check_heads=True)

    with create_engine(database.get_connection_url()).connect() as connection:
        assert inspect(connection).has_table("alembic_version")
        schema = inspect(connection)
        assert {
            "users",
            "invites",
            "sessions",
            "cards",
            "bookmarks",
            "trials",
            "reviews",
        } <= set(schema.get_table_names())
        for table, keys in (
            ("trials", ["user_id", "request_id"]),
            ("bookmarks", ["user_id", "card_id"]),
            ("cards", ["author_id", "request_id"]),
        ):
            assert keys in [
                constraint["column_names"]
                for constraint in schema.get_unique_constraints(table)
            ]
            assert {fk["referred_table"] for fk in schema.get_foreign_keys(table)} >= {
                "users"
            }
    command.check(config)


@pytest.fixture
def legacy_engine(database, monkeypatch):
    name = "legacy_" + token_hex(8)
    admin = create_engine(database.get_connection_url(), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        conn.exec_driver_sql(f'CREATE DATABASE "{name}"')
    monkeypatch.setenv("POSTGRES_DB", name)
    admin.dispose()
    engine = create_engine(admin.url.set(database=name))
    yield engine
    engine.dispose()


def test_legacy_card_survives_photo_upgrade(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "0001")
    engine = legacy_engine
    with engine.begin() as conn:
        conn.exec_driver_sql(
            "INSERT INTO users(name,role) VALUES ('Test','participant')"
        )
        conn.exec_driver_sql("""INSERT INTO cards
            (author_id,request_id,category,title,difference,steps,photo_key,status)
            VALUES (1,gen_random_uuid(),'food','a','b','c','old.webp','pending')""")
    command.upgrade(config, "head")
    command.check(config)
    with engine.begin() as conn:
        assert conn.exec_driver_sql(
            "SELECT photo_key,photo_alt,photo_equivalent,photo_sha256 FROM cards"
        ).one() == ("old.webp", None, None, None)
        for size in (31, 33):
            with pytest.raises(IntegrityError), conn.begin_nested():
                conn.exec_driver_sql("UPDATE cards SET photo_sha256=%s", (bytes(size),))
        conn.exec_driver_sql("UPDATE cards SET photo_sha256=%s", (bytes(32),))
        conn.exec_driver_sql("DELETE FROM cards")
        assert not conn.exec_driver_sql("SELECT photo_sha256 FROM cards").all()


def test_legacy_trials_survive_photo_upgrade(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "0002")
    with legacy_engine.begin() as conn:
        conn.exec_driver_sql(
            "INSERT INTO users(name,role) VALUES ('Test','participant')"
        )
        conn.exec_driver_sql("""INSERT INTO cards
            (author_id,request_id,category,title,difference,steps,photo_key,status,published_at)
            VALUES (1,gen_random_uuid(),'food','a','b','c','card.webp','published',now())""")
        conn.exec_driver_sql("""INSERT INTO trials
            (user_id,card_id,request_id,outcome,note,photo_key) VALUES
            (1,1,gen_random_uuid(),'mixed','No photo',NULL),
            (1,1,gen_random_uuid(),'positive','Legacy','trial.webp')""")
        original = (
            conn.exec_driver_sql("SELECT * FROM trials ORDER BY id").mappings().all()
        )

    command.upgrade(config, "head")
    command.check(config)
    with legacy_engine.begin() as conn:
        rows = conn.exec_driver_sql("SELECT * FROM trials ORDER BY id").mappings().all()
        assert rows == [
            dict(row, photo_alt=None, photo_equivalent=None, photo_sha256=None)
            for row in original
        ]
        update = "UPDATE trials SET photo_sha256=%s WHERE photo_key IS NOT NULL"
        for size in (31, 33):
            with (
                pytest.raises(IntegrityError, match="ck_trial_digest"),
                conn.begin_nested(),
            ):
                conn.exec_driver_sql(update, (bytes(size),))
        digest = bytes(range(32))
        conn.exec_driver_sql(update, (digest,))

    with pytest.raises(RuntimeError, match="retain the pilot records"):
        command.downgrade(config, "0002")
    command.current(config, check_heads=True)
    with legacy_engine.begin() as conn:
        assert (
            conn.exec_driver_sql(
                "DELETE FROM trials WHERE photo_key IS NOT NULL RETURNING photo_sha256"
            ).scalar_one()
            == digest
        )
        assert (
            conn.exec_driver_sql("SELECT photo_sha256 FROM trials").scalar_one() is None
        )


def test_trial_photo_downgrade_is_still_refused(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "0003")
    with pytest.raises(RuntimeError, match="Suspend trial writes"):
        command.downgrade(config, "0002")


def test_review_downgrade_is_still_refused(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "0004")
    with pytest.raises(RuntimeError, match="retain the review records"):
        command.downgrade(config, "0003")


CARD = """INSERT INTO cards
    (author_id,request_id,category,title,difference,steps,photo_key,status,published_at)
    VALUES (1,gen_random_uuid(),'food','a','b','c','card.webp',%s,now())"""


def test_legacy_cards_survive_review_upgrade(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "0003")
    statuses = ("pending", "published", "rejected", "archived")
    with legacy_engine.begin() as conn:
        conn.exec_driver_sql(
            "INSERT INTO users(name,role) VALUES ('A','participant'),('B','reviewer')"
        )
        for status in statuses:
            conn.exec_driver_sql(CARD, (status,))
        original = (
            conn.exec_driver_sql("SELECT * FROM cards ORDER BY id").mappings().all()
        )

    command.upgrade(config, "head")
    command.check(config)
    with legacy_engine.begin() as conn:
        rows = conn.exec_driver_sql("SELECT * FROM cards ORDER BY id").mappings().all()
        assert rows == [
            dict(row, submission=1, resubmit_photo=None) for row in original
        ]
        assert not conn.exec_driver_sql("SELECT id FROM reviews").all()

        # The 4B.4 application inserts cards without the new columns.
        conn.exec_driver_sql(CARD, ("closed",))
        assert (
            conn.exec_driver_sql(
                "SELECT submission FROM cards WHERE status='closed'"
            ).scalar_one()
            == 1
        )
        for statement, constraint in (
            ("UPDATE cards SET status='unknown'", "ck_card_status"),
            ("UPDATE cards SET submission=0", "ck_card_submission"),
            ("UPDATE users SET role='admin'", "ck_user_role"),
        ):
            with (
                pytest.raises(IntegrityError, match=constraint),
                conn.begin_nested(),
            ):
                conn.exec_driver_sql(statement)

    with pytest.raises(RuntimeError, match="retain the pilot records"):
        command.downgrade(config, "0003")
    command.current(config, check_heads=True)


def test_review_constraints(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    insert = """INSERT INTO reviews(card_id,reviewer_id,submission,decision,reason)
        VALUES (%s,1,%s,%s,%s)"""
    with legacy_engine.begin() as conn:
        conn.exec_driver_sql("INSERT INTO users(name,role) VALUES ('B','reviewer')")
        for _ in range(2):
            conn.exec_driver_sql(CARD, ("published",))

        def refused(constraint, *values):
            with (
                pytest.raises(IntegrityError, match=constraint),
                conn.begin_nested(),
            ):
                conn.exec_driver_sql(insert, values)

        refused("ck_review_decision", 1, 1, "pending", "a")
        refused("ck_review_reason", 1, 1, "approved", "a")
        for decision in ("rejected", "closed"):
            for reason in (None, "", "   ", "a" * 501):
                refused("ck_review_reason", 1, 1, decision, reason)

        conn.exec_driver_sql(insert, (1, 1, "rejected", "a"))
        refused("uq_review_submission", 1, 1, "rejected", "a")
        refused("uq_review_submission", 1, 1, "approved", None)
        conn.exec_driver_sql(insert, (1, 2, "approved", None))
        conn.exec_driver_sql(insert, (1, 2, "closed", "a" * 500))
        refused("uq_review_closure", 1, 2, "closed", "a")
        refused("uq_review_closure", 1, 3, "closed", "a")
        conn.exec_driver_sql(insert, (2, 1, "approved", None))
        conn.exec_driver_sql(insert, (2, 1, "closed", "a"))


def test_review_upgrade_stops_on_an_unknown_role(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "0003")
    with legacy_engine.begin() as conn:
        conn.exec_driver_sql("INSERT INTO users(name,role) VALUES ('A','admin')")
    with pytest.raises(DBAPIError, match="participant or reviewer"):
        command.upgrade(config, "head")
    with legacy_engine.begin() as conn:
        assert (
            conn.exec_driver_sql("SELECT version_num FROM alembic_version").scalar_one()
            == "0003"
        )
        assert not inspect(conn).has_table("reviews")
        conn.exec_driver_sql("UPDATE users SET role='reviewer'")
    command.upgrade(config, "head")
    command.check(config)


PILOT_KEYS = {
    "pilots": ["id"],
    "pilot_members": ["pilot_id", "user_id"],
    "card_views": ["pilot_id", "user_id", "card_id"],
}


def test_pilot_tables_store_only_the_planned_columns(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    command.check(config)
    schema = inspect(legacy_engine)
    extra = {"pilots": ["starts_at"], "card_views": ["first_viewed_at"]}
    for table, keys in PILOT_KEYS.items():
        assert schema.has_table(table)
        columns = schema.get_columns(table)
        assert [column["name"] for column in columns] == keys + extra.get(table, [])
        assert not any(column["nullable"] for column in columns)
        assert schema.get_pk_constraint(table)["constrained_columns"] == keys


def test_legacy_rows_survive_pilot_upgrade(legacy_engine):
    config = Config("alembic.ini")
    command.upgrade(config, "0004")
    with legacy_engine.begin() as conn:
        conn.exec_driver_sql(
            "INSERT INTO users(name,role) VALUES ('A','participant'),('B','reviewer')"
        )
        conn.exec_driver_sql(CARD, ("published",))
        conn.exec_driver_sql("""INSERT INTO trials
            (user_id,card_id,request_id,outcome,note)
            VALUES (2,1,gen_random_uuid(),'mixed','n')""")
        conn.exec_driver_sql("INSERT INTO bookmarks(user_id,card_id) VALUES (2,1)")
        conn.exec_driver_sql("""INSERT INTO reviews
            (card_id,reviewer_id,submission,decision) VALUES (1,2,1,'approved')""")

    def rows():
        with legacy_engine.begin() as conn:
            return [
                conn.exec_driver_sql(query).mappings().all()
                for query in (
                    "SELECT * FROM users ORDER BY id",
                    "SELECT * FROM cards",
                    "SELECT * FROM trials",
                    "SELECT * FROM bookmarks",
                    "SELECT * FROM reviews",
                )
            ]

    original = rows()
    assert all(original)
    command.upgrade(config, "head")
    command.check(config)
    assert rows() == original
    with legacy_engine.begin() as conn:
        assert not conn.exec_driver_sql("SELECT id FROM pilots").all()

    with pytest.raises(RuntimeError, match="retain the pilot records"):
        command.downgrade(config, "0004")
    command.current(config, check_heads=True)


def test_pilot_keys_refuse_repeats_and_unknown_people(legacy_engine):
    command.upgrade(Config("alembic.ini"), "head")
    member = "INSERT INTO pilot_members(pilot_id,user_id) VALUES (%s,%s)"
    view = """INSERT INTO card_views(pilot_id,user_id,card_id,first_viewed_at)
        VALUES (%s,%s,%s,now())"""
    with legacy_engine.begin() as conn:
        conn.exec_driver_sql(
            "INSERT INTO users(name,role) VALUES "
            "('A','participant'),('B','participant'),('C','participant')"
        )
        for _ in range(2):
            conn.exec_driver_sql(CARD, ("published",))
            conn.exec_driver_sql("INSERT INTO pilots(starts_at) VALUES (now())")
        for values in ((1, 1), (1, 2), (2, 2)):
            conn.exec_driver_sql(member, values)
        for values in ((1, 2, 1), (1, 2, 2), (2, 2, 1)):
            conn.exec_driver_sql(view, values)

        def refused(statement, constraint, *values):
            with (
                pytest.raises(IntegrityError, match=constraint),
                conn.begin_nested(),
            ):
                conn.exec_driver_sql(statement, values)

        refused(member, "pk_pilot_members", 1, 2)
        refused(member, "fk_pilot_member_pilot", 3, 1)
        refused(member, "fk_pilot_member_user", 1, 4)
        refused(view, "pk_card_views", 1, 2, 1)
        # Person 3 is in no pilot, and person 1 is only in the first one.
        refused(view, "fk_card_view_member", 1, 3, 1)
        refused(view, "fk_card_view_member", 2, 1, 1)
        refused(view, "fk_card_view_card", 1, 2, 3)


def test_backup_restores_every_row_and_keeps_working(database, legacy_engine):
    """The commands match the backup steps in the README."""
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    with Session(legacy_engine) as db:
        seed_cards(db)
        reader = pilot_member(db)
        issue(db, reader)
        pilot = db.scalars(select(Pilot.id)).one()
        card = db.scalars(select(Card).order_by(Card.id)).first()
        assert card is not None
        card.photo_alt, card.photo_sha256 = "Çığ, ışık ve öğütülmüş biber", bytes(32)
        stamp = datetime.now(UTC)
        db.add_all(
            [
                Bookmark(user_id=reader, card_id=card.id),
                Review(
                    card_id=card.id,
                    reviewer_id=reader,
                    submission=1,
                    decision="approved",
                ),
                Login(digest="d", csrf="c", user_id=reader, expires_at=stamp),
                CardView(
                    pilot_id=pilot,
                    user_id=reader,
                    card_id=card.id,
                    first_viewed_at=stamp,
                ),
            ]
        )
        db.commit()

    def rows(engine):
        with engine.connect() as conn:
            return {
                table.name: conn.execute(
                    select(table).order_by(*table.primary_key)
                ).all()
                for table in Base.metadata.sorted_tables
            }

    def run(*arguments):
        result = database.exec([arguments[0], "-U", "elseform", *arguments[1:]])
        assert result.exit_code == 0, result.output.decode()

    original = rows(legacy_engine)
    assert all(original.values())
    source = legacy_engine.url.database
    restored = "restored_" + token_hex(8)
    archive = f"/tmp/{restored}.dump"  # noqa: S108 - inside the test container
    run("pg_dump", "-Fc", "-f", archive, source)
    run("createdb", restored)
    run("pg_restore", "-d", restored, "--exit-on-error", archive)

    engine = create_engine(legacy_engine.url.set(database=restored))
    try:
        assert rows(engine) == original
        with pytest.MonkeyPatch.context() as env:
            env.setenv("POSTGRES_DB", restored)
            command.current(config, check_heads=True)
            command.check(config)
        with Session(engine) as db:
            # New rows continue after the restored ones, and repeats stay refused.
            highest = db.scalar(select(func.max(User.id)))
            user = User(name="Sonradan")
            db.add(user)
            db.flush()
            assert highest is not None and user.id > highest
            db.add(Bookmark(user_id=reader, card_id=original["cards"][0].id))
            with pytest.raises(IntegrityError, match="user_id_card_id"):
                db.flush()
    finally:
        engine.dispose()
