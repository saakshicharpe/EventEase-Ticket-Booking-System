
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.models import User, Event, Booking
from app.routers import auth, events, bookings


Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Event Ticket Booking API",
    description="Incubyte Event Ticket Booking System",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(events.router)
app.include_router(bookings.router)


@app.get("/")
def root():
    return {"message": "Welcome to Event Ticket Booking System"}


@app.get("/health")
def health_check():
    return {"message": "Event Ticket Booking API is running"}
