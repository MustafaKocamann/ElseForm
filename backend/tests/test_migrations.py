from secrets import token_hex

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlalchemy.exc import DBAPIError, IntegrityError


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

    with pytest.raises(RuntimeError, match="retain the review records"):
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

    with pytest.raises(RuntimeError, match="retain the review records"):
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
