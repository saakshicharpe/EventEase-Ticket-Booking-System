
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database import Base, get_db
from app.models.user import User
from app.services.auth_service import hash_password, create_access_token


@pytest.fixture
def client(tmp_path):
    test_engine = create_engine(
        f"sqlite:///{tmp_path / 'test_events.db'}",
        connect_args={"check_same_thread": False},
    )

    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine,
    )

    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


@pytest.fixture
def admin_token(client):
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    admin = User(
        name="Admin User",
        email="admin@test.com",
        password_hash=hash_password("adminpass123"),
        is_admin=True,
    )

    db.add(admin)
    db.commit()
    db.refresh(admin)

    token = create_access_token(admin.id)

    try:
        yield token
    finally:
        try:
            next(db_generator)
        except StopIteration:
            pass


@pytest.fixture
def event_data():
    return {
        "event_code": "TEST2027",
        "name": "Python Developer Conference",
        "venue": "Indore Convention Centre",
        "category": "Technology",
        "starts_at": (
            datetime.now(timezone.utc) + timedelta(days=30)
        ).isoformat(),
        "ticket_price": 500,
        "available_seats": 100,
    }


def admin_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_create_event(client, admin_token, event_data):
    response = client.post(
        "/api/events/",
        json=event_data,
        headers=admin_headers(admin_token),
    )

    assert response.status_code == 201
    assert response.json()["event_code"] == "TEST2027"


def test_add_seats(client, admin_token, event_data):
    create_response = client.post(
        "/api/events/",
        json=event_data,
        headers=admin_headers(admin_token),
    )

    event_id = create_response.json()["id"]

    response = client.post(
        f"/api/events/{event_id}/add-seats",
        json={"seats": 50},
        headers=admin_headers(admin_token),
    )

    assert response.status_code == 200
    assert response.json()["message"] == "Seats added successfully"
    assert response.json()["available_seats"] == 150
