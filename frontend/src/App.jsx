
import { useEffect, useState } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";

function getLocalDateString(dateValue) {
  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isPastEvent(event) {
  const eventTime = new Date(event.starts_at).getTime();

  return Number.isNaN(eventTime) || eventTime <= Date.now();
}

function getErrorMessage(data, fallback) {
  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (Array.isArray(data?.detail)) {
    return data.detail.map((item) => item.msg).join(", ");
  }

  return fallback;
}

function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem("token") || ""
  );

  const [currentUser, setCurrentUser] = useState(null);
  const [events, setEvents] = useState([]);
  const [myBookings, setMyBookings] = useState([]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [ticketCounts, setTicketCounts] = useState({});

  const [mode, setMode] = useState("login");
  const [showAuth, setShowAuth] = useState(false);
  const [showBookings, setShowBookings] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [editingEventId, setEditingEventId] = useState(null);

  const [eventForm, setEventForm] = useState({
    event_code: "",
    name: "",
    venue: "",
    category: "",
    starts_at: "",
    ticket_price: "",
    available_seats: "",
  });

  const [seatInputs, setSeatInputs] = useState({});

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    if (token) {
      localStorage.setItem("token", token);
      fetchProfile(token);
    } else {
      localStorage.removeItem("token");
      setCurrentUser(null);
      setMyBookings([]);
    }
  }, [token]);

  async function fetchEvents() {
    try {
      const response = await fetch(`${API_URL}/api/events/`);

      if (!response.ok) {
        throw new Error("Unable to load events.");
      }

      const data = await response.json();
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError("Unable to connect to the server. Please check backend.");
    }
  }

  async function fetchProfile(authToken) {
    try {
      const response = await fetch(`${API_URL}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (!response.ok) {
        throw new Error("Unable to load profile.");
      }

      const data = await response.json();
      setCurrentUser(data);
    } catch (err) {
      console.error(err);
      setCurrentUser(null);
    }
  }

  async function fetchMyBookings() {
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/api/bookings/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Unable to load bookings.");
      }

      const data = await response.json();
      setMyBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError("Unable to load your bookings.");
    }
  }

  async function handleAuth(event) {
    event.preventDefault();

    setError("");
    setMessage("");
    setLoading(true);

    try {
      if (mode === "register") {
        const registerResponse = await fetch(
          `${API_URL}/api/auth/register`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name: name.trim(),
              email: email.trim(),
              password,
            }),
          }
        );

        const registerData = await registerResponse.json();

        if (!registerResponse.ok) {
          throw new Error(
            getErrorMessage(registerData, "Registration failed.")
          );
        }

        setMessage("Registration successful! Please login.");
        setMode("login");
        setPassword("");
      } else {
        const formData = new URLSearchParams();
        formData.append("username", email.trim());
        formData.append("password", password);

        const response = await fetch(`${API_URL}/api/auth/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: formData,
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            getErrorMessage(data, "Login failed.")
          );
        }

        setToken(data.access_token);
        setShowAuth(false);
        setPassword("");
        setMessage("Login successful!");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    setToken("");
    setCurrentUser(null);
    setShowAdmin(false);
    setShowBookings(false);
    setShowAuth(false);
    setMessage("You have been logged out.");
  }

  async function bookEvent(event) {
    if (!token) {
      setShowAuth(true);
      setMode("login");
      setMessage("Please login to book tickets.");
      return;
    }

    if (isPastEvent(event)) {
      setError("This event has already ended.");
      return;
    }

    const tickets = Number(ticketCounts[event.id] || 1);

    if (
      !Number.isInteger(tickets) ||
      tickets < 1 ||
      tickets > Number(event.available_seats)
    ) {
      setError(
        `Please enter a valid quantity between 1 and ${event.available_seats}.`
      );
      return;
    }

    try {
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/events/${event.id}/book`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ tickets }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Booking failed.")
        );
      }

      setMessage(`Booking successful! Booking ID: ${data.id}`);

      await fetchEvents();
      await fetchMyBookings();
    } catch (err) {
      setError(err.message);
    }
  }

  async function cancelBooking(bookingId) {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/bookings/${bookingId}/cancel`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Cancellation failed.")
        );
      }

      setMessage("Booking cancelled successfully.");

      await fetchMyBookings();
      await fetchEvents();
    } catch (err) {
      setError(err.message);
    }
  }

  function resetEventForm() {
    setEditingEventId(null);

    setEventForm({
      event_code: "",
      name: "",
      venue: "",
      category: "",
      starts_at: "",
      ticket_price: "",
      available_seats: "",
    });
  }

  function handleEventFormChange(event) {
    const { name, value } = event.target;

    setEventForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function saveEvent(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const eventDate = new Date(eventForm.starts_at);
    const price = Number(eventForm.ticket_price);
    const seats = Number(eventForm.available_seats);

    if (Number.isNaN(eventDate.getTime())) {
      setError("Please enter a valid event date and time.");
      return;
    }

    if (eventDate.getTime() <= Date.now()) {
      setError("Event date and time must be in the future.");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setError("Please enter a valid ticket price.");
      return;
    }

    if (!Number.isInteger(seats) || seats < 0) {
      setError("Available seats must be a non-negative whole number.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        ...eventForm,
        event_code: eventForm.event_code.trim(),
        name: eventForm.name.trim(),
        venue: eventForm.venue.trim(),
        category: eventForm.category.trim(),
        starts_at: eventDate.toISOString(),
        ticket_price: price,
        available_seats: seats,
      };

      const url = editingEventId
        ? `${API_URL}/api/events/${editingEventId}`
        : `${API_URL}/api/events/`;

      const response = await fetch(url, {
        method: editingEventId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to save event.")
        );
      }

      setMessage(
        editingEventId
          ? "Event updated successfully!"
          : "Event created successfully!"
      );

      resetEventForm();
      await fetchEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function editEvent(event) {
    setEditingEventId(event.id);

    const localDate = new Date(event.starts_at);

    if (Number.isNaN(localDate.getTime())) {
      setError("This event has an invalid date and cannot be edited.");
      return;
    }

    const dateValue = new Date(
      localDate.getTime() -
        localDate.getTimezoneOffset() * 60000
    )
      .toISOString()
      .slice(0, 16);

    setEventForm({
      event_code: event.event_code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      starts_at: dateValue,
      ticket_price: event.ticket_price,
      available_seats: event.available_seats,
    });

    setShowAdmin(true);
    setShowBookings(false);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function deleteEvent(eventId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this event?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/events/${eventId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        const data = await response.json();

        throw new Error(
          getErrorMessage(data, "Unable to delete event.")
        );
      }

      setMessage("Event deleted successfully!");
      await fetchEvents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addSeats(eventId) {
    const seats = Number(seatInputs[eventId]);

    if (!Number.isInteger(seats) || seats < 1) {
      setError("Please enter a valid number of seats.");
      return;
    }

    try {
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/events/${eventId}/add-seats`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ seats }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to add seats.")
        );
      }

      setMessage("Seats added successfully!");

      setSeatInputs((previous) => ({
        ...previous,
        [eventId]: "",
      }));

      await fetchEvents();
    } catch (err) {
      setError(err.message);
    }
  }

  function clearFilters() {
    setSearch("");
    setCategory("");
    setDateFrom("");
    setDateTo("");
    setMinPrice("");
    setMaxPrice("");
  }

  const invalidDateRange =
    Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const invalidPriceRange =
    minPrice !== "" &&
    maxPrice !== "" &&
    Number(minPrice) > Number(maxPrice);

  const invalidPriceInput =
    (minPrice !== "" && Number(minPrice) < 0) ||
    (maxPrice !== "" && Number(maxPrice) < 0);

  const filteredEvents = events.filter((event) => {
    const searchText = search.trim().toLowerCase();

    const matchesSearch =
      String(event.name || "").toLowerCase().includes(searchText) ||
      String(event.venue || "").toLowerCase().includes(searchText) ||
      String(event.category || "").toLowerCase().includes(searchText);

    const matchesCategory =
      !category || event.category === category;

    const eventDate = getLocalDateString(event.starts_at);

    const matchesDateFrom =
      !dateFrom || eventDate >= dateFrom;

    const matchesDateTo =
      !dateTo || eventDate <= dateTo;

    const price = Number(event.ticket_price);

    const matchesMinPrice =
      minPrice === "" || price >= Number(minPrice);

    const matchesMaxPrice =
      maxPrice === "" || price <= Number(maxPrice);

    return (
      matchesSearch &&
      matchesCategory &&
      matchesDateFrom &&
      matchesDateTo &&
      matchesMinPrice &&
      matchesMaxPrice
    );
  });

  const categories = [
    ...new Set(events.map((event) => event.category)),
  ];

  return (
    <div className="app">
      <nav className="navbar">
        <a
          href="#home"
          className="logo"
          onClick={() => {
            setShowAdmin(false);
            setShowBookings(false);
          }}
        >
          EventEase<span>.</span>
        </a>

        <div className="nav-links">
          <button
            onClick={() => {
              setShowAdmin(false);
              setShowBookings(false);
              window.scrollTo({
                top: 0,
                behavior: "smooth",
              });
            }}
          >
            Explore Events
          </button>

          {token && (
            <button
              onClick={async () => {
                setShowBookings(true);
                setShowAdmin(false);
                await fetchMyBookings();
              }}
            >
              My Bookings
            </button>
          )}

          {currentUser?.is_admin && (
            <button
              onClick={() => {
                setShowAdmin(!showAdmin);
                setShowBookings(false);
                setMessage("");
                setError("");
              }}
            >
              Admin Dashboard
            </button>
          )}

          {token ? (
            <button className="nav-login" onClick={logout}>
              Logout
            </button>
          ) : (
            <button
              className="nav-login"
              onClick={() => {
                setShowAuth(true);
                setMode("login");
              }}
            >
              Login / Sign Up
            </button>
          )}
        </div>
      </nav>

      <main>
        {message && (
          <div className="app-message success-message">
            {message}
            <button onClick={() => setMessage("")}>×</button>
          </div>
        )}

        {error && (
          <div className="app-message error-message">
            {error}
            <button onClick={() => setError("")}>×</button>
          </div>
        )}

        {showAuth && !token && (
          <section className="auth-section">
            <div className="auth-card">
              <button
                className="close-auth"
                onClick={() => setShowAuth(false)}
              >
                ×
              </button>

              <h2>
                {mode === "login" ? "Welcome Back" : "Create Account"}
              </h2>

              <p>
                {mode === "login"
                  ? "Login to book your favourite events."
                  : "Register to start booking events."}
              </p>

              <form onSubmit={handleAuth}>
                {mode === "register" && (
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                )}

                <input
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <input
                  type="password"
                  placeholder="Password (minimum 8 characters)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={loading}
                >
                  {loading
                    ? "Please wait..."
                    : mode === "login"
                      ? "Login"
                      : "Create Account"}
                </button>
              </form>

              <p className="auth-switch">
                {mode === "login"
                  ? "Don't have an account?"
                  : "Already have an account?"}

                <button
                  onClick={() => {
                    setMode(
                      mode === "login" ? "register" : "login"
                    );
                    setError("");
                    setMessage("");
                  }}
                >
                  {mode === "login" ? "Sign Up" : "Login"}
                </button>
              </p>
            </div>
          </section>
        )}

        {showAdmin && currentUser?.is_admin ? (
          <section className="admin-section">
            <div className="section-heading">
              <p className="eyebrow">ADMINISTRATION</p>
              <h1>Admin Dashboard</h1>
              <p>
                Manage events, update details and add available seats.
              </p>
            </div>

            <div className="admin-form-card">
              <h2>
                {editingEventId ? "Update Event" : "Create New Event"}
              </h2>

              <form onSubmit={saveEvent} className="admin-event-form">
                <input
                  name="event_code"
                  placeholder="Unique Event Code"
                  value={eventForm.event_code}
                  onChange={handleEventFormChange}
                  required
                />

                <input
                  name="name"
                  placeholder="Event Name"
                  value={eventForm.name}
                  onChange={handleEventFormChange}
                  required
                />

                <input
                  name="venue"
                  placeholder="Venue"
                  value={eventForm.venue}
                  onChange={handleEventFormChange}
                  required
                />

                <input
                  name="category"
                  placeholder="Category"
                  value={eventForm.category}
                  onChange={handleEventFormChange}
                  required
                />

                <label>
                  Event Date and Time
                  <input
                    type="datetime-local"
                    name="starts_at"
                    value={eventForm.starts_at}
                    onChange={handleEventFormChange}
                    required
                  />
                </label>

                <input
                  type="number"
                  name="ticket_price"
                  placeholder="Ticket Price"
                  min="0"
                  step="0.01"
                  value={eventForm.ticket_price}
                  onChange={handleEventFormChange}
                  required
                />

                <input
                  type="number"
                  name="available_seats"
                  placeholder="Available Seats"
                  min="0"
                  step="1"
                  value={eventForm.available_seats}
                  onChange={handleEventFormChange}
                  required
                />

                <div className="admin-form-actions">
                  <button
                    type="submit"
                    className="primary-btn"
                    disabled={loading}
                  >
                    {loading
                      ? "Please wait..."
                      : editingEventId
                        ? "Update Event"
                        : "Create Event"}
                  </button>

                  {editingEventId && (
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={resetEventForm}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="admin-events">
              <h2>Manage Events ({events.length})</h2>

              {events.length === 0 ? (
                <p>No events available.</p>
              ) : (
                events.map((event) => (
                  <div className="admin-event-row" key={event.id}>
                    <div>
                      <h3>{event.name}</h3>
                      <p>
                        {event.venue} · {event.category}
                      </p>
                      <p>
                        Event Code: {event.event_code} · Seats:{" "}
                        {event.available_seats}
                      </p>
                    </div>

                    <div className="admin-row-actions">
                      <button
                        className="secondary-btn"
                        onClick={() => editEvent(event)}
                      >
                        Edit
                      </button>

                      <button
                        className="danger-btn"
                        onClick={() => deleteEvent(event.id)}
                      >
                        Delete
                      </button>

                      <div className="add-seats-control">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          placeholder="Seats"
                          value={seatInputs[event.id] || ""}
                          onChange={(e) =>
                            setSeatInputs((previous) => ({
                              ...previous,
                              [event.id]: e.target.value,
                            }))
                          }
                        />

                        <button
                          className="secondary-btn"
                          onClick={() => addSeats(event.id)}
                        >
                          Add Seats
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : showBookings ? (
          <section className="bookings-section">
            <div className="section-heading">
              <p className="eyebrow">YOUR ACCOUNT</p>
              <h1>My Bookings</h1>
              <p>View and manage your event reservations.</p>
            </div>

            {myBookings.length === 0 ? (
              <p className="empty-message">
                You haven't booked any events yet.
              </p>
            ) : (
              <div className="bookings-list">
                {myBookings.map((booking) => (
                  <div className="booking-card" key={booking.id}>
                    <div>
                      <h3>Booking #{booking.id}</h3>
                      <p>Event ID: {booking.event_id}</p>
                      <p>Tickets: {booking.tickets}</p>
                      <p>
                        Total: ₹
                        {Number(booking.total_price).toFixed(2)}
                      </p>
                      <p>
                        Status: <strong>{booking.status}</strong>
                      </p>
                    </div>

                    {booking.status !== "cancelled" && (
                      <button
                        className="danger-btn"
                        onClick={() => cancelBooking(booking.id)}
                      >
                        Cancel Booking
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            <section className="hero" id="home">
              <div className="hero-content">
                <p className="eyebrow">
                  DISCOVER · BOOK · EXPERIENCE
                </p>

                <h1>
                  Make Every
                  <br />
                  Moment <span>Count.</span>
                </h1>

                <p>
                  Discover exciting events around you and reserve
                  your tickets in just a few clicks.
                </p>

                <button
                  className="hero-btn"
                  onClick={() =>
                    document
                      .getElementById("events")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                >
                  Explore Events →
                </button>
              </div>
            </section>

            <section className="events-section" id="events">
              <div className="section-heading">
                <p className="eyebrow">WHAT'S HAPPENING</p>
                <h2>Upcoming Events</h2>
                <p>Find your next unforgettable experience.</p>
              </div>

              <div className="search-controls">
                <input
                  type="text"
                  placeholder="Search by event, venue or category..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">All Categories</option>

                  {categories.map((item) => (
                    <option value={item} key={item}>
                      {item}
                    </option>
                  ))}
                </select>

                <label>
                  From Date
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </label>

                <label>
                  To Date
                  <input
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </label>

                <input
                  type="number"
                  min="0"
                  placeholder="Min Price (₹)"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                />

                <input
                  type="number"
                  min="0"
                  placeholder="Max Price (₹)"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />

                <button
                  className="secondary-btn"
                  type="button"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              </div>

              {invalidDateRange && (
                <p className="error-message">
                  From Date cannot be later than To Date.
                </p>
              )}

              {invalidPriceRange && (
                <p className="error-message">
                  Minimum price cannot be greater than maximum price.
                </p>
              )}

              {invalidPriceInput && (
                <p className="error-message">
                  Price cannot be negative.
                </p>
              )}

              {filteredEvents.length === 0 ? (
                <p className="empty-message">
                  No upcoming events found.
                </p>
              ) : (
                <div className="event-grid">
                  {filteredEvents.map((event) => {
                    const pastEvent = isPastEvent(event);
                    const ticketValue = Number(
                      ticketCounts[event.id] || 1
                    );

                    const invalidTicketCount =
                      !Number.isInteger(ticketValue) ||
                      ticketValue < 1 ||
                      ticketValue > Number(event.available_seats);

                    const soldOut = Number(event.available_seats) <= 0;

                    const bookingDisabled =
                      pastEvent ||
                      soldOut ||
                      invalidTicketCount ||
                      invalidDateRange ||
                      invalidPriceRange ||
                      invalidPriceInput;

                    return (
                      <div className="event-card" key={event.id}>
                        <div className="event-card-content">
                          <span className="event-category">
                            {event.category}
                          </span>

                          <h3>{event.name}</h3>

                          <p>📍 {event.venue}</p>

                          <p>
                            📅{" "}
                            {new Date(event.starts_at).toLocaleString(
                              "en-IN",
                              {
                                dateStyle: "medium",
                                timeStyle: "short",
                              }
                            )}
                          </p>

                          <p>
                            🎟 {event.available_seats} seats available
                          </p>

                          <div className="event-card-bottom">
                            <strong>
                              ₹
                              {Number(event.ticket_price).toFixed(2)}
                            </strong>

                            <div className="booking-controls">
                              <input
                                type="number"
                                min="1"
                                max={event.available_seats}
                                step="1"
                                value={ticketCounts[event.id] ?? 1}
                                disabled={soldOut || pastEvent}
                                onChange={(e) =>
                                  setTicketCounts((previous) => ({
                                    ...previous,
                                    [event.id]: e.target.value,
                                  }))
                                }
                              />

                              <button
                                className="primary-btn"
                                disabled={bookingDisabled}
                                onClick={() => bookEvent(event)}
                              >
                                {pastEvent
                                  ? "Event Ended"
                                  : soldOut
                                    ? "Sold Out"
                                    : "Book Now"}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="footer">
        <h2>
          EventEase<span>.</span>
        </h2>

        <p>Discover events. Create memories.</p>

        <p>
          © {new Date().getFullYear()} EventEase. All rights reserved.
        </p>
      </footer>
    </div>
  );
}

export default App;
