
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database import Base, get_db


@pytest.fixture
def client(tmp_path):
    test_database = tmp_path / "test.db"

    test_engine = create_engine(
        f"sqlite:///{test_database}",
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


def register_test_user(client):
    return client.post(
        "/api/auth/register",
        json={
            "name": "Test User",
            "email": "test@example.com",
            "password": "testpass123",
        },
    )


def test_user_registration(client):
    response = register_test_user(client)

    assert response.status_code == 201
    assert response.json()["name"] == "Test User"
    assert response.json()["email"] == "test@example.com"
    assert response.json()["is_admin"] is False
    assert "password_hash" not in response.json()


def test_duplicate_email_registration(client):
    register_test_user(client)

    response = register_test_user(client)

    assert response.status_code == 409
    assert response.json()["detail"] == "Email is already registered"


def test_user_login(client):
    register_test_user(client)

    response = client.post(
        "/api/auth/login",
        data={
            "username": "test@example.com",
            "password": "testpass123",
        },
    )

    assert response.status_code == 200
    assert "access_token" in response.json()
    assert response.json()["token_type"] == "bearer"


def test_login_with_wrong_password(client):
    register_test_user(client)

    response = client.post(
        "/api/auth/login",
        data={
            "username": "test@example.com",
            "password": "wrongpassword",
        },
    )

    assert response.status_code == 401


def test_get_profile_with_token(client):
    register_test_user(client)

    login_response = client.post(
        "/api/auth/login",
        data={
            "username": "test@example.com",
            "password": "testpass123",
        },
    )

    token = login_response.json()["access_token"]

    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["email"] == "test@example.com"


def test_get_profile_without_token(client):
    response = client.get("/api/auth/me")

    assert response.status_code == 401
