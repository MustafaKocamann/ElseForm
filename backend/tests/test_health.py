from fastapi.testclient import TestClient

from app.main import app


def test_health_when_postgres_is_available(database):
    with TestClient(app) as client:
        response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_does_not_disclose_connection_errors(database, monkeypatch):
    monkeypatch.setenv("POSTGRES_PASSWORD", database.password + "-invalid")
    with TestClient(app, raise_server_exceptions=False) as client:
        response = client.get("/api/health")

    assert response.status_code == 503
    assert response.json() == {"detail": "unavailable"}
