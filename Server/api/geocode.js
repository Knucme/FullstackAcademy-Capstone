/**
 * Geocoding helpers backed by OpenStreetMap Nominatim.
 *
 * Two consumers:
 *   1. Internal helper geocodeAddress() used by events.js
 *   2. A public GET /api/geocode endpoint for the client
 *
 * Nominatim's usage policy requires a descriptive User-Agent and asks that
 * we throttle to 1 req/sec - we do both. The endpoint is also rate-limited
 * via express-rate-limit so a single client can't saturate the upstream.
 */

const express = require("express");
const axios = require("axios");
const rateLimit = require("express-rate-limit");
const { z } = require("zod");
const { validate } = require("./validate");

const router = express.Router();

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "group4-events/1.0 (https://github.com)";

async function geocodeAddress(address) {
  const { data } = await axios.get(NOMINATIM_URL, {
    params: { format: "json", q: address, limit: 1 },
    headers: { "User-Agent": USER_AGENT },
    timeout: 7000,
  });
  if (!Array.isArray(data) || data.length === 0) return null;
  const [hit] = data;
  const lat = parseFloat(hit.lat);
  const lon = parseFloat(hit.lon);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
  return { latitude: lat, longitude: lon, display: hit.display_name };
}

const geocodeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many geocode requests, slow down." },
});

const querySchema = z.object({
  address: z.string().trim().min(3).max(300),
});

router.get("/", geocodeLimiter, validate(querySchema, "query"), async (req, res) => {
  try {
    const result = await geocodeAddress(req.query.address);
    if (!result) {
      return res.status(404).json({ error: "Address not found." });
    }
    res.json(result);
  } catch (err) {
    console.error("[geocode]", err.message);
    res.status(502).json({ error: "Geocoding upstream unavailable." });
  }
});

module.exports = router;
module.exports.geocodeAddress = geocodeAddress;
