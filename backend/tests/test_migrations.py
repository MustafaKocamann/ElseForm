from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect


def test_upgrade_initializes_an_empty_postgres_database(database):
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    command.current(config, check_heads=True)

    with create_engine(database.get_connection_url()).connect() as connection:
        assert inspect(connection).has_table("alembic_version")
