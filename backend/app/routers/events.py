
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_admin_user
from app.models.event import Event
from app.models.user import User
from app.schemas.event import EventCreate, EventResponse


router = APIRouter(prefix="/api/events", tags=["Events"])


class SeatAddition(BaseModel):
    seats: int = Field(ge=1)


@router.post("/", response_model=EventResponse, status_code=201)
def create_event(
    data: EventCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    existing = db.query(Event).filter(
        Event.event_code == data.event_code
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Event code already exists"
        )

    if data.starts_at.replace(tzinfo=None) <= datetime.now(
        timezone.utc
    ).replace(tzinfo=None):
        raise HTTPException(
            status_code=400,
            detail="Event date must be in the future"
        )

    event = Event(**data.model_dump())
    db.add(event)
    db.commit()
    db.refresh(event)

    return event


@router.get("/", response_model=list[EventResponse])
@router.get("/search", response_model=list[EventResponse])
def list_events(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    db: Session = Depends(get_db)
):
    query = db.query(Event).filter(
        Event.starts_at > datetime.utcnow()
    )

    if search:
        term = f"%{search}%"
        query = query.filter(
            (Event.name.ilike(term)) |
            (Event.venue.ilike(term)) |
            (Event.category.ilike(term))
        )

    if category:
        query = query.filter(
            Event.category.ilike(category)
        )

    if date_from:
        query = query.filter(
            Event.starts_at >= date_from.replace(tzinfo=None)
        )

    if date_to:
        query = query.filter(
            Event.starts_at <= date_to.replace(tzinfo=None)
        )

    if min_price is not None:
        query = query.filter(
            Event.ticket_price >= min_price
        )

    if max_price is not None:
        query = query.filter(
            Event.ticket_price <= max_price
        )

    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        raise HTTPException(
            status_code=400,
            detail="Minimum price cannot exceed maximum price"
        )

    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=400,
            detail="Start date cannot be after end date"
        )

    return query.order_by(Event.starts_at.asc()).all()


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: int,
    db: Session = Depends(get_db)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    return event


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    data: EventCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    duplicate = db.query(Event).filter(
        Event.event_code == data.event_code,
        Event.id != event_id
    ).first()

    if duplicate:
        raise HTTPException(
            status_code=409,
            detail="Event code already exists"
        )

    for key, value in data.model_dump().items():
        setattr(event, key, value)

    db.commit()
    db.refresh(event)

    return event


@router.delete("/{event_id}")
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    db.delete(event)
    db.commit()

    return {"message": "Event deleted successfully"}


@router.post("/{event_id}/add-seats")
def add_seats(
    event_id: int,
    data: SeatAddition,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if not event:
        raise HTTPException(
            status_code=404,
            detail="Event not found"
        )

    event.available_seats += data.seats
    db.commit()
    db.refresh(event)

    return {
        "message": "Seats added successfully",
        "available_seats": event.available_seats
    }
