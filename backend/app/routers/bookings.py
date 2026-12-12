
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.schemas.booking import BookingCreate, BookingResponse


router = APIRouter(tags=["Bookings"])


# Book tickets for an event
@router.post(
    "/api/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=201
)
def book_event(
    event_id: int,
    data: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    event = (
        db.query(Event)
        .filter(Event.id == event_id)
        .with_for_update()
        .first()
    )

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.starts_at <= datetime.utcnow():
        raise HTTPException(
            status_code=400,
            detail="Cannot book a past event"
        )

    if data.tickets > event.available_seats:
        raise HTTPException(
            status_code=400,
            detail="Not enough seats available"
        )

    booking = Booking(
        user_id=current_user.id,
        event_id=event.id,
        tickets=data.tickets,
        total_price=event.ticket_price * data.tickets,
        status="confirmed"
    )

    event.available_seats -= data.tickets

    db.add(booking)
    db.commit()
    db.refresh(booking)

    return booking


# Get bookings of the logged-in user
@router.get(
    "/api/bookings/me",
    response_model=list[BookingResponse]
)
def my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.booked_at.desc())
        .all()
    )


# Cancel a booking
@router.post("/api/bookings/{booking_id}/cancel")
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.user_id == current_user.id
        )
        .first()
    )

    if not booking:
        raise HTTPException(
            status_code=404,
            detail="Booking not found"
        )

    if booking.status == "cancelled":
        raise HTTPException(
            status_code=400,
            detail="Booking is already cancelled"
        )

    event = (
        db.query(Event)
        .filter(Event.id == booking.event_id)
        .first()
    )

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    if event.starts_at <= datetime.utcnow():
        raise HTTPException(
            status_code=400,
            detail="Cannot cancel after event starts"
        )

    booking.status = "cancelled"
    event.available_seats += booking.tickets

    db.commit()

    return {"message": "Booking cancelled successfully"}
