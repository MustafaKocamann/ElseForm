from secrets import token_hex

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from testcontainers.community.postgres import PostgresContainer

from app.main import app


@pytest.fixture(scope="session")
def postgres():
    with PostgresContainer(
        "postgres:17-bookworm",
        username="elseform",
        dbname="elseform",
        password=token_hex(16),
        driver="psycopg",
    ) as database:
        yield database


@pytest.fixture
def database(postgres, monkeypatch):
    monkeypatch.setenv("POSTGRES_HOST", postgres.get_container_host_ip())
    monkeypatch.setenv("POSTGRES_PORT", str(postgres.get_exposed_port(5432)))
    monkeypatch.setenv("POSTGRES_PASSWORD", postgres.password)
    return postgres


@pytest.fixture
def db(database, monkeypatch):
    name = "test_" + token_hex(8)
    admin = create_engine(database.get_connection_url(), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        conn.exec_driver_sql(f'CREATE DATABASE "{name}"')
    admin.dispose()
    monkeypatch.setenv("POSTGRES_DB", name)
    monkeypatch.setenv("WEB_ORIGIN", "http://testserver")
    command.upgrade(Config("alembic.ini"), "head")
    engine = create_engine(admin.url.set(database=name))
    with Session(engine, expire_on_commit=False) as session:
        yield session
    engine.dispose()


@pytest.fixture
def client(db):
    with TestClient(app, headers={"origin": "http://testserver"}) as browser:
        yield browser
