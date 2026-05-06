import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";

import api from "../../lib/api";

const CATEGORIES = [
  ["ARTS", "Arts"],
  ["SCIENCE", "Science"],
  ["SPORTS", "Sports"],
  ["TRAVEL", "Travel"],
  ["FOOD", "Food"],
  ["MUSICS", "Music"],
  ["RELIGIOUS", "Religious"],
  ["POLITICAL", "Political"],
];

function todayISO() {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60_000;
  return new Date(now - tzOffset).toISOString().slice(0, 10);
}

// Splits the original Date ISO into separate {Date, Time} fields the form
// needs, and unwraps the nested category object.
function normalise(stateEvent) {
  if (!stateEvent) return null;
  const dateOnly = stateEvent.Date?.slice(0, 10) || todayISO();
  const timeOnly = stateEvent.Date?.slice(11, 16) || "12:00";
  const category =
    stateEvent.category?.Category || stateEvent.category || "ARTS";
  return { ...stateEvent, Date: dateOnly, Time: timeOnly, category };
}

function EventUpdate() {
  const userId = useSelector((s) => s.auth.user?.id);
  const navigate = useNavigate();
  const location = useLocation();

  const initial = useMemo(() => normalise(location.state), [location.state]);
  const [event, setEvent] = useState(initial);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  if (!userId) return <h4>You need to be logged in to view this page.</h4>;
  if (!initial) return <h4>No event to update.</h4>;
  if (initial.CreatorId !== userId) return <h4>Forbidden.</h4>;

  const startDate = todayISO();

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (
      !event.EventTitle ||
      !event.Date ||
      !event.Time ||
      !event.Street ||
      !event.City ||
      !event.State ||
      !event.ZipCode ||
      !event.Details ||
      !event.MaximumAttendies ||
      !event.category
    ) {
      setError("All fields are required.");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.put(`/events/${event.id}`, {
        updates: {
          EventTitle: event.EventTitle,
          Details: event.Details,
          MaximumAttendies: Number(event.MaximumAttendies),
          Street: event.Street,
          City: event.City,
          State: event.State,
          ZipCode: Number(event.ZipCode),
          Date: event.Date,
          Time: event.Time,
          category: event.category,
        },
      });
      if (data?.id) navigate(`/event/${data.id}`, { replace: true });
    } catch (err) {
      setError(err.userMessage || "Could not update event.");
    } finally {
      setLoading(false);
    }
  }

  function setField(name, value) {
    setEvent((prev) => ({ ...prev, [name]: value }));
  }

  return (
    <div className="page">
      <h1>Update Event</h1>
      {error && <p className="error">{error}</p>}
      <form className="form" onSubmit={handleSubmit}>
        <label>Title: <input type="text" value={event.EventTitle} onChange={(e) => setField("EventTitle", e.target.value)} /></label>
        <label>
          Category:{" "}
          <select value={event.category} onChange={(e) => setField("category", e.target.value)}>
            {CATEGORIES.map(([v, label]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>
        </label>
        <label>Date: <input type="date" min={startDate} value={event.Date} onChange={(e) => setField("Date", e.target.value)} /></label>
        <label>Time: <input type="time" value={event.Time} onChange={(e) => setField("Time", e.target.value)} /></label>
        <label>Street: <input type="text" value={event.Street} onChange={(e) => setField("Street", e.target.value)} /></label>
        <label>City: <input type="text" value={event.City} onChange={(e) => setField("City", e.target.value)} /></label>
        <label>State: <input type="text" value={event.State} onChange={(e) => setField("State", e.target.value)} /></label>
        <label>Zip Code: <input type="number" value={event.ZipCode} onChange={(e) => setField("ZipCode", e.target.value)} /></label>
        <label>Maximum Attendees: <input type="number" min={1} value={event.MaximumAttendies} onChange={(e) => setField("MaximumAttendies", e.target.value)} /></label>
        <label>Detail: <textarea rows={4} cols={50} value={event.Details} onChange={(e) => setField("Details", e.target.value)} /></label>
        {event.Picture && <img src={event.Picture} alt="event" height={250} width={300} />}
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Updating..." : "Update"}
        </button>
      </form>
    </div>
  );
}

export default EventUpdate;
