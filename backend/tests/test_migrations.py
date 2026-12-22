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


def test_legacy_card_survives_photo_upgrade(database, monkeypatch):
    name = "legacy_" + token_hex(8)
    admin = create_engine(database.get_connection_url(), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        conn.exec_driver_sql(f'CREATE DATABASE "{name}"')
    monkeypatch.setenv("POSTGRES_DB", name)
    config = Config("alembic.ini")
    command.upgrade(config, "0001")
    engine = create_engine(admin.url.set(database=name))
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
