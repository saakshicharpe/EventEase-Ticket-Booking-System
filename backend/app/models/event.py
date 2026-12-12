
from datetime import datetime

from sqlalchemy import String, Integer, Float, DateTime
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)

    event_code: Mapped[str] = mapped_column(
        String(30),
        unique=True,
        nullable=False
    )

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    venue: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)

    starts_at: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False
    )

    ticket_price: Mapped[float] = mapped_column(
        Float,
        nullable=False
    )

    available_seats: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0
    )
