/**
 * Legacy shim. The app no longer uses Google Maps - it uses react-leaflet
 * with OpenStreetMap tiles so no API key is required. This file exists only
 * so any stale imports don't break the build; it resolves immediately.
 */
export default function loadGoogleMapsAPI() {
  return Promise.resolve(null);
}
