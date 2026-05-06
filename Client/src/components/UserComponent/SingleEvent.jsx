import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { MapContainer, TileLayer, Marker } from "react-leaflet";

import api from "../../lib/api";

function SingleEvent() {
  const { id } = useParams();
  const userId = useSelector((s) => s.auth.user?.id);
  const token = useSelector((s) => s.auth.token);

  const navigate = useNavigate();
  const commentRef = useRef();

  const [event, setEvent] = useState(null);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get(`/events/${id}`);
        if (!cancelled) setEvent(data);
      } catch (err) {
        if (!cancelled) setError(err.userMessage || "Failed to load event.");
      }
    })();
    return () => { cancelled = true; };
  }, [id, version]);

  if (error) return <p className="error">{error}</p>;
  if (!event) return <p>Loading event...</p>;

  const isCreator = userId && event.CreatorId === userId;
  const alreadyRsvpd = (event.RSVPUsers || []).some((u) => u.userID === userId);
  const eventFull =
    (event.RSVPUsers?.length ?? 0) >= (event.MaximumAttendies ?? 0);
  const canRsvp = token && !isCreator && !alreadyRsvpd && !eventFull;

  const formattedDate = event.Date
    ? new Date(event.Date).toLocaleString()
    : "";

  async function rsvp() {
    setBusy(true);
    try {
      await api.post(`/rsvp/${id}`);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.userMessage || "RSVP failed.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelRsvp() {
    setBusy(true);
    try {
      await api.delete(`/rsvp/${id}`);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.userMessage || "Could not cancel RSVP.");
    } finally {
      setBusy(false);
    }
  }

  async function postComment() {
    const value = commentRef.current?.value?.trim();
    if (!value) return;
    setBusy(true);
    try {
      await api.post(`/events/${id}/comment`, { Comment: value });
      commentRef.current.value = "";
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.userMessage || "Could not post comment.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvent() {
    if (!window.confirm("Delete this event? This cannot be undone.")) return;
    try {
      await api.delete(`/events/${id}`);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.userMessage || "Could not delete event.");
    }
  }

  return (
    <div className="page">
      <header>
        <h1>{event.EventTitle}</h1>
        {isCreator && (
          <span>
            <button className="cancel" onClick={deleteEvent}>Delete</button>{" "}
            <button
              className="btn"
              onClick={() => navigate("/event/update", { state: event })}
            >
              Update
            </button>
          </span>
        )}
      </header>

      {event.Picture && (
        <img src={event.Picture} alt={event.EventTitle} width={400} />
      )}

      <p><span className="user_detail">Detail:</span> {event.Details}</p>
      {event.category && (
        <p><span className="user_detail">Category:</span> {event.category.Category}</p>
      )}
      <p><span className="user_detail">Location:</span> {event.LocationDisplay}</p>
      <p><span className="user_detail">When:</span> {formattedDate}</p>
      <p>
        <span className="user_detail">Capacity:</span>{" "}
        {event.RSVPUsers?.length ?? 0} / {event.MaximumAttendies}
      </p>
      <p><span className="user_detail">Created by:</span> {event.CreatorName}</p>

      {token && (
        <div>
          {canRsvp && (
            <button className="btn" onClick={rsvp} disabled={busy}>
              RSVP
            </button>
          )}
          {alreadyRsvpd && !isCreator && (
            <button className="cancel" onClick={cancelRsvp} disabled={busy}>
              Cancel RSVP
            </button>
          )}
          {eventFull && !alreadyRsvpd && !isCreator && (
            <p>This event is full.</p>
          )}
        </div>
      )}

      <div className="rsvp_div">
        <h3>Attendees ({event.RSVPUsers?.length ?? 0})</h3>
        <div className="rsvp_card">
          {event.RSVPUsers?.map((u) => (
            <div className="single_rsvp_card" key={u.userID}>
              {u.Userpic && (
                <img
                  className="micro_image"
                  src={u.Userpic}
                  alt={u.User_fname}
                  height={50}
                  width={50}
                />
              )}
              <div>{u.User_fname}</div>
            </div>
          ))}
        </div>
      </div>

      {Number.isFinite(event.Latitude) && Number.isFinite(event.Longitude) && (
        <div className="small_map">
          <MapContainer
            center={[event.Latitude, event.Longitude]}
            zoom={15}
            style={{ width: 400, height: 400 }}
            scrollWheelZoom={false}
          >
            <TileLayer
              attribution='&copy; OpenStreetMap'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={[event.Latitude, event.Longitude]} />
          </MapContainer>
          <a
            className="btn"
            target="_blank"
            rel="noopener noreferrer"
            href={`https://www.openstreetmap.org/?mlat=${event.Latitude}&mlon=${event.Longitude}#map=16/${event.Latitude}/${event.Longitude}`}
          >
            Open in OpenStreetMap
          </a>
        </div>
      )}

      <div>
        <h3>Comments</h3>
        {token && (
          <div className="comment_box">
            <textarea ref={commentRef} rows={3} cols={30} maxLength={2000} />
            <button className="btn" onClick={postComment} disabled={busy}>
              Post
            </button>
          </div>
        )}
        <div className="comment_card">
          {event.Comment?.map((c) => (
            <div className="comment_card_small" key={c.id}>
              {c.User_pic && (
                <img
                  className="micro_image"
                  src={c.User_pic}
                  alt=""
                  height={50}
                  width={50}
                />
              )}
              <span><strong>{c.User_fname}: </strong></span>
              <p>{c.Comment}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default SingleEvent;
