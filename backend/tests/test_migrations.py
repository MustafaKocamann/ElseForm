from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect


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
