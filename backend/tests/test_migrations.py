from secrets import token_hex

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect
from sqlalchemy.exc import IntegrityError


def test_upgrade_initializes_an_empty_postgres_database(database):
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    command.current(config, check_heads=True)

    with create_engine(database.get_connection_url()).connect() as connection:
        assert inspect(connection).has_table("alembic_version")
        schema = inspect(connection)
        assert {"users", "invites", "sessions", "cards", "bookmarks", "trials"} <= set(
            schema.get_table_names()
        )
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

    with pytest.raises(RuntimeError, match="Suspend trial writes"):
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
