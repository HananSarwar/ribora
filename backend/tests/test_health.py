from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db import get_session
from app.main import app

client = TestClient(app)


def test_health_works_without_a_database():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_db_reports_an_unreachable_database():
    # Port 1 refuses connections, so this fails at once.
    engine = create_engine("postgresql+psycopg://nobody:secret@127.0.0.1:1/none")

    def broken_session():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_session] = broken_session
    try:
        response = client.get("/health/db")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 503
    assert response.json() == {"detail": "Database is not reachable"}
