from secrets import token_hex

import pytest
from testcontainers.community.postgres import PostgresContainer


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
