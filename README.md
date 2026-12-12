# EventEase – Event Ticket Booking System

A full-stack Event Ticket Booking System developed as part of the **Incubyte Software Craftsperson Apprenticeship Assessment**.

EventEase allows users to discover upcoming events, search and filter events, book tickets, manage their bookings, and cancel eligible reservations. Administrators can manage events and available seats through an admin dashboard.

## Features

### User Authentication
- User registration and login.
- JWT-based authentication.
- Password hashing.
- Protected user-specific routes.

### Event Management
- View upcoming events.
- Search events by name, venue, and category.
- Filter events by category, date, and ticket price.
- View individual event details.
- Admin can create, update, and delete events.
- Admin can add seats to existing events.

### Ticket Booking
- Book one or more tickets.
- Validate ticket availability.
- Prevent booking for past events.
- Calculate and store total booking price.
- View personal booking history.
- Cancel eligible bookings.
- Restore available seats after successful cancellation.
- Prevent duplicate and unauthorized cancellations.

### Admin Dashboard
- Create new events.
- Edit event details.
- Delete events.
- Add available seats.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, CSS |
| Backend | Python, FastAPI |
| Database | SQLite |
| ORM | SQLAlchemy |
| Authentication | JWT |
| Validation | Pydantic |
| Testing | Pytest, HTTPX |

## Project Structure

```text
event-ticket-booking/
├── backend/
│   ├── app/
│   │   ├── models/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── database.py
│   │   ├── dependencies.py
│   │   └── main.py
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── index.css
│   └── package.json
├── screenshots/
├── prompts/
├── test-reports/
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites
- Python 3.11+
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd event-ticket-booking
```

### 2. Backend Setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Start the backend:

```bash
PYTHONPATH=. uvicorn app.main:app --reload
```

- Backend: http://127.0.0.1:8000
- API documentation: http://127.0.0.1:8000/docs

### 3. Frontend Setup

Open another terminal:

```bash
cd event-ticket-booking/frontend
npm install
npm run dev
```

Frontend: http://localhost:5173

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/events/` | List events |
| POST | `/api/events/` | Create event (Admin) |
| GET | `/api/events/{event_id}` | Get event details |
| PUT | `/api/events/{event_id}` | Update event (Admin) |
| DELETE | `/api/events/{event_id}` | Delete event (Admin) |
| POST | `/api/events/{event_id}/add-seats` | Add seats (Admin) |
| POST | `/api/events/{event_id}/book` | Book tickets |
| GET | `/api/bookings/me` | View personal bookings |
| POST | `/api/bookings/{booking_id}/cancel` | Cancel booking |

## Running Tests

From the backend directory, activate the virtual environment and run:

```bash
PYTHONPATH=. pytest -v
```

**Latest verified test result:** 23 passed, 1 warning.

The test execution report is available in `test-reports/pytest-results.txt`.

## Screenshots

## Screenshots

### Homepage
![Homepage](screenshots/Homepage.png)

### Registration
![Registration](screenshots/RegistrationPage.png)

### Login
![Login](screenshots/LoginPage.png)

### Admin Dashboard
![Admin Dashboard](screenshots/AdminDashboard.png)

### Event Management
![Event Management](screenshots/Create%3AEdit_EventManagement.png)

### Ticket Booking
![Successful Booking](screenshots/TicketBookingSuccesfully.png)

### My Bookings
![My Bookings](screenshots/MyBookingPage.png)

### Cancelled Booking
![Cancelled Booking](screenshots/CancelledBookingStatus.png)

## My AI Usage

**AI Tool Used:**
- ChatGPT (OpenAI)

**How AI Was Used:**
- Understanding the assessment requirements and planning the project structure.
- Getting guidance on FastAPI, React, SQLite, and JWT authentication.
- Assistance with debugging and resolving implementation issues.
- Reviewing and improving test cases.
- Improving README documentation and setup instructions.

**Reflection:**

AI was used as a development assistant throughout the project. Its suggestions were reviewed, tested, and adapted before being integrated. This process helped me understand implementation approaches and resolve development issues. I remain responsible for the final code, testing, and maintenance of the project.
## Future Improvements

- Improved admin account provisioning.
- Enhanced automated test coverage.
- Deployment to a cloud hosting platform.

## Author

**Saakshi Charpe**  
B.Tech – Computer Science and Engineering  
Medi-Caps University

---

*Built as part of the Incubyte Software Craftsperson Apprenticeship Assessment.*