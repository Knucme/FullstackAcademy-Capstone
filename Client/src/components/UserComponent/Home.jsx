import { useEffect, useState } from "react";
import EventMap from "./EventMap";
import api from "../../lib/api";

function Home() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get("/events");
        if (!cancelled) setEvents(Array.isArray(data) ? data : []);
      } catch (err) {
        if (!cancelled) setError(err.userMessage || "Failed to load events.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="page">
      <h1>Events Near You</h1>
      {error && <p className="error">{error}</p>}
      {loading && <p>Loading events...</p>}
      <EventMap events={events} />
      {events.length === 0 && !loading && (
        <p>No events yet. Be the first to <a href="/createevent">create one</a>.</p>
      )}
    </div>
  );
}

export default Home;
