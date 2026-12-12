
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
        f"sqlite:///{tmp_path / 'test_bookings.db'}",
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
def user_tokens(client):
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    users = [
        User(
            name="User One",
            email="one@test.com",
            password_hash=hash_password("password123"),
            is_admin=False,
        ),
        User(
            name="User Two",
            email="two@test.com",
            password_hash=hash_password("password123"),
            is_admin=False,
        ),
    ]

    db.add_all(users)
    db.commit()

    for user in users:
        db.refresh(user)

    tokens = {
        user.email: create_access_token(user.id)
        for user in users
    }

    try:
        yield tokens
    finally:
        try:
            next(db_generator)
        except StopIteration:
            pass


@pytest.fixture
def event_id(client, user_tokens):
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    from app.models.event import Event

    event = Event(
        event_code="BOOK2027",
        name="Python Developer Conference",
        venue="Indore Convention Centre",
        category="Technology",
        starts_at=datetime.now(timezone.utc).replace(tzinfo=None)
        + timedelta(days=30),
        ticket_price=500,
        available_seats=10,
    )

    db.add(event)
    db.commit()
    db.refresh(event)

    created_event_id = event.id

    try:
        yield created_event_id
    finally:
        try:
            next(db_generator)
        except StopIteration:
            pass


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_book_event_success(client, user_tokens, event_id):
    response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    assert response.status_code == 201
    assert response.json()["tickets"] == 2
    assert response.json()["total_price"] == 1000
    assert response.json()["status"] == "confirmed"


def test_booking_more_than_available_seats(client, user_tokens, event_id):
    response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 11},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Not enough seats available"


def test_booking_zero_tickets(client, user_tokens, event_id):
    response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 0},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    assert response.status_code == 422


def test_booking_nonexistent_event(client, user_tokens):
    response = client.post(
        "/api/events/9999/book",
        json={"tickets": 1},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    assert response.status_code == 404


def test_booking_without_login(client, event_id):
    response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 1},
    )

    assert response.status_code == 401


def test_list_my_bookings(client, user_tokens, event_id):
    client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    response = client.get(
        "/api/bookings/me",
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["tickets"] == 2


def test_user_sees_only_own_bookings(client, user_tokens, event_id):
    client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    response = client.get(
        "/api/bookings/me",
        headers=auth_headers(user_tokens["two@test.com"]),
    )

    assert response.status_code == 200
    assert response.json() == []


def test_cancel_booking_success(client, user_tokens, event_id):
    booking_response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    booking_id = booking_response.json()["id"]

    response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    assert response.status_code == 200
    assert response.json()["message"] == "Booking cancelled successfully"


def test_user_cannot_cancel_another_users_booking(
    client, user_tokens, event_id
):
    booking_response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    booking_id = booking_response.json()["id"]

    response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=auth_headers(user_tokens["two@test.com"]),
    )

    assert response.status_code == 404


def test_booking_cannot_be_cancelled_twice(client, user_tokens, event_id):
    booking_response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    booking_id = booking_response.json()["id"]
    headers = auth_headers(user_tokens["one@test.com"])

    client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers,
    )

    response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers,
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Booking is already cancelled"

def test_cancellation_restores_available_seats(client, user_tokens, event_id):
    headers = auth_headers(user_tokens["one@test.com"])

    booking_response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 3},
        headers=headers,
    )
    booking_id = booking_response.json()["id"]

    cancel_response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers,
    )

    assert cancel_response.status_code == 200

    event_response = client.get(f"/api/events/{event_id}")

    assert event_response.status_code == 200
    assert event_response.json()["available_seats"] == 10


def test_cannot_book_past_event(client, user_tokens):
    from app.models.event import Event

    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    past_event = Event(
        event_code="PAST2020",
        name="Past Technology Event",
        venue="Indore",
        category="Technology",
        starts_at=datetime.utcnow() - timedelta(days=1),
        ticket_price=500,
        available_seats=10,
    )

    db.add(past_event)
    db.commit()
    db.refresh(past_event)
    past_event_id = past_event.id

    try:
        next(db_generator)
    except StopIteration:
        pass

    response = client.post(
        f"/api/events/{past_event_id}/book",
        json={"tickets": 1},
        headers=auth_headers(user_tokens["one@test.com"]),
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Cannot book a past event"


def test_cannot_cancel_after_event_starts(client, user_tokens, event_id):
    from app.models.event import Event

    headers = auth_headers(user_tokens["one@test.com"])

    booking_response = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=headers,
    )
    booking_id = booking_response.json()["id"]

    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)

    event = db.query(Event).filter(Event.id == event_id).first()
    event.starts_at = datetime.utcnow() - timedelta(minutes=1)
    db.commit()

    try:
        next(db_generator)
    except StopIteration:
        pass

    response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers,
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Cannot cancel after event starts"
