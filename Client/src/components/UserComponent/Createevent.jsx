import { useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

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

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function todayISO() {
  // Use the local timezone for the min-date so users aren't blocked by UTC.
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60_000;
  return new Date(now - tzOffset).toISOString().slice(0, 10);
}

function Createevent() {
  const token = useSelector((state) => state.auth.token);
  const navigate = useNavigate();

  const startDate = todayISO();

  const [form, setForm] = useState({
    title: "",
    category: "ARTS",
    eventDate: startDate,
    eventTime: "12:00",
    street: "",
    city: "",
    eventState: "",
    zipCode: "",
    maxAttendees: 1,
    detail: "",
  });
  const [previewSource, setPreviewSource] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  function setField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image must be smaller than 3MB.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setPreviewSource(reader.result);
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const required = ["title", "eventDate", "eventTime", "street", "city", "eventState", "zipCode", "detail"];
    for (const k of required) {
      if (!String(form[k] || "").trim()) {
        setError("All fields are required.");
        return;
      }
    }
    if (form.maxAttendees < 1) {
      setError("Maximum attendees must be at least 1.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/events", {
        category: form.category,
        Date: form.eventDate,
        Time: form.eventTime,
        Street: form.street,
        City: form.city,
        State: form.eventState,
        ZipCode: form.zipCode,
        EventTitle: form.title,
        Details: form.detail,
        MaximumAttendies: form.maxAttendees,
        Picture: previewSource || undefined,
      });
      if (data?.id) {
        navigate(`/event/${data.id}`, { replace: true });
      } else {
        setError("Event was created but no id was returned.");
      }
    } catch (err) {
      setError(err.userMessage || "Could not create event.");
    } finally {
      setLoading(false);
    }
  }

  if (!token) return <h2>Login or register to create an event.</h2>;

  return (
    <div className="page">
      <h1>Create an Event!</h1>
      {error && <p className="error">{error}</p>}
      {previewSource && (
        <img src={previewSource} alt="event preview" height={300} width={400} />
      )}
      <form className="create_event_form" onSubmit={handleSubmit}>
        <label>
          Title:{" "}
          <input
            type="text"
            value={form.title}
            onChange={(e) => setField("title", e.target.value)}
            maxLength={140}
          />
        </label>
        <label>
          Category:{" "}
          <select
            value={form.category}
            onChange={(e) => setField("category", e.target.value)}
          >
            {CATEGORIES.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date:{" "}
          <input
            type="date"
            min={startDate}
            value={form.eventDate}
            onChange={(e) => setField("eventDate", e.target.value)}
          />
        </label>
        <label>
          Time:{" "}
          <input
            type="time"
            value={form.eventTime}
            onChange={(e) => setField("eventTime", e.target.value)}
          />
        </label>
        <label>
          Street:{" "}
          <input
            type="text"
            value={form.street}
            onChange={(e) => setField("street", e.target.value)}
          />
        </label>
        <label>
          City:{" "}
          <input
            type="text"
            value={form.city}
            onChange={(e) => setField("city", e.target.value)}
          />
        </label>
        <label>
          State:{" "}
          <input
            type="text"
            value={form.eventState}
            onChange={(e) => setField("eventState", e.target.value)}
          />
        </label>
        <label>
          Zip Code:{" "}
          <input
            type="number"
            value={form.zipCode}
            onChange={(e) => setField("zipCode", e.target.value)}
          />
        </label>
        <label>
          Maximum Attendees:{" "}
          <input
            type="number"
            min={1}
            value={form.maxAttendees}
            onChange={(e) => setField("maxAttendees", Number(e.target.value))}
          />
        </label>
        <label>
          Detail:{" "}
          <textarea
            rows={4}
            cols={50}
            value={form.detail}
            onChange={(e) => setField("detail", e.target.value)}
            maxLength={5000}
          />
        </label>
        <label>
          Picture:{" "}
          <input
            type="file"
            accept=".png,.jpeg,.jpg"
            onChange={handleFile}
          />
        </label>
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Creating..." : "Submit"}
        </button>
      </form>
    </div>
  );
}

export default Createevent;
