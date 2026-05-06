/**
 * Map of all events using react-leaflet + OpenStreetMap tiles.
 *
 * Switched from Google Maps so the deployed app doesn't require a billable
 * API key. Tiles are served by OpenStreetMap and are free for portfolio use.
 *
 * The default Leaflet marker icon assumes a Webpack-style asset pipeline;
 * we point it at the CDN-hosted PNGs so the markers render correctly under
 * Vite's bundler.
 */

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { useNavigate } from "react-router-dom";

// Fix Leaflet default-icon paths for Vite bundles.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const FALLBACK_CENTER = { lat: 47.5951518, lng: -122.3316393 }; // Seattle

function Recenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView([center.lat, center.lng]);
  }, [center, map]);
  return null;
}

export default function EventMap({ events = [] }) {
  const [center, setCenter] = useState(FALLBACK_CENTER);
  const navigate = useNavigate();

  // Best-effort geolocation. Failures are silent - we just keep the fallback.
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {}
    );
  }, []);

  return (
    <div className="mapBox">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={10}
        scrollWheelZoom
        style={{ width: "100%", maxWidth: 800, height: 600 }}
      >
        <Recenter center={center} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {events
          .filter((e) => Number.isFinite(e.Latitude) && Number.isFinite(e.Longitude))
          .map((event) => (
            <Marker
              key={event.id}
              position={[event.Latitude, event.Longitude]}
            >
              <Popup>
                <div className="info-window-content">
                  <h2
                    className="info-window-title"
                    style={{ cursor: "pointer" }}
                    onClick={() => navigate(`/event/${event.id}`)}
                  >
                    {event.EventTitle}
                  </h2>
                  {event.Picture && (
                    <img
                      src={event.Picture}
                      alt={event.EventTitle}
                      className="info-window-img"
                    />
                  )}
                  {event.Details && (
                    <p>{event.Details.slice(0, 80)}...</p>
                  )}
                  <p>{new Date(event.Date).toLocaleString()}</p>
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>
    </div>
  );
}
