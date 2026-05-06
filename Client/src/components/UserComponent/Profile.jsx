import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

import api from "../../lib/api";

function Profile() {
  const token = useSelector((s) => s.auth.token);
  const id = useSelector((s) => s.auth.user?.id);
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [created, setCreated] = useState([]);
  const [rsvpd, setRsvpd] = useState([]);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const [p, c, r] = await Promise.all([
          api.get(`/users/${id}`),
          api.get(`/users/${id}/events`),
          api.get(`/rsvp`),
        ]);
        if (cancelled) return;
        setProfile(p.data);
        setCreated(Array.isArray(c.data) ? c.data : []);
        setRsvpd(Array.isArray(r.data) ? r.data : []);
      } catch (err) {
        if (!cancelled) setError(err.userMessage || "Failed to load profile.");
      }
    })();
    return () => { cancelled = true; };
  }, [id, version]);

  if (!token) return <h2>Access denied. Please log in.</h2>;

  async function deleteEvent(eventId) {
    if (!window.confirm("Delete this event?")) return;
    try {
      await api.delete(`/events/${eventId}`);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.userMessage || "Could not delete event.");
    }
  }

  async function cancelRsvp(eventId) {
    try {
      await api.delete(`/rsvp/${eventId}`);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.userMessage || "Could not cancel RSVP.");
    }
  }

  return (
    <div className="page">
      <h1>User Profile</h1>
      {error && <p className="error">{error}</p>}
      {profile && (
        <>
          <div className="user_detail_card">
            {profile.ProfilePic && (
              <img src={profile.ProfilePic} alt="profile" height={200} width={200} />
            )}
            <p><span className="user_detail">Email:</span> {profile.Email}</p>
            <p><span className="user_detail">First Name:</span> {profile.FirstName}</p>
            <p><span className="user_detail">Last Name:</span> {profile.LastName}</p>
            <p><span className="user_detail">Zip:</span> {profile.ZipCode}</p>
          </div>

          <h3>Events Created</h3>
          {created.length === 0 && <p>No events created yet.</p>}
          <ul className="event_list">
            {created.map((event) => (
              <li className="list_title" key={event.id}>
                {event.EventTitle}
                <button className="cancel" onClick={() => deleteEvent(event.id)}>Delete</button>
                <button className="btn" onClick={() => navigate(`/event/${event.id}`)}>Detail</button>
              </li>
            ))}
          </ul>

          <h3>Events RSVP&apos;d</h3>
          {rsvpd.length === 0 && <p>No RSVPs yet.</p>}
          <ul className="event_list">
            {rsvpd.map((row) => (
              <li className="list_title" key={row.eventID}>
                {row.event?.EventTitle}
                {row.event?.CreatorId !== id && (
                  <button className="cancel" onClick={() => cancelRsvp(row.eventID)}>
                    Cancel RSVP
                  </button>
                )}
                <button className="btn" onClick={() => navigate(`/event/${row.eventID}`)}>
                  Detail
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default Profile;
