/**
 * Group4 Events API - Express bootstrap.
 *
 * Hardening applied:
 *  - helmet for sensible default security headers
 *  - express-rate-limit on auth-sensitive routes
 *  - CORS locked down to a configurable allowlist
 *  - JSON body limit reduced from 50mb to 5mb (still enough for base64 images)
 *  - Request body logging removed (it was leaking plaintext passwords in dev)
 *  - All required env vars validated at startup; the process exits early if any
 *    secret is missing rather than booting in a half-broken state.
 */

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const { assertEnv, env } = require("./api/config");
const apiRouter = require("./api");

// Fail fast if critical secrets aren't set. Render-friendly behaviour: the
// service crashes on boot instead of silently accepting unsigned tokens.
assertEnv();

const app = express();

// Trust the first proxy hop so req.ip / rate-limiter work correctly behind
// Render's load balancer.
app.set("trust proxy", 1);

// --- Security middleware --------------------------------------------------
app.use(helmet());

// CORS allowlist. CLIENT_ORIGIN can be a single URL or a comma-separated list
// (e.g. "https://group4-events.onrender.com,http://localhost:5173").
const allowedOrigins = env.CLIENT_ORIGIN.split(",").map((o) => o.trim());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow tools like curl / health checks (no Origin header)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);

// --- Body parsing ---------------------------------------------------------
// 5mb is enough for base64 profile/event images; the previous 50mb opened a
// trivial DoS vector.
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ limit: "5mb", extended: true }));

// --- Logging --------------------------------------------------------------
if (env.NODE_ENV !== "test") {
  app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
}

// --- Health check ---------------------------------------------------------
// Render uses this to determine when the service is ready.
app.get("/healthz", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

app.get("/", (_req, res) => {
  res.json({
    name: "Group4 Events API",
    version: "1.0.0",
    docs: "/api",
  });
});

// --- API routes -----------------------------------------------------------
app.use("/api", apiRouter);

// --- 404 ------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

// --- Centralised error handler -------------------------------------------
// Never leak raw stack traces or Prisma error messages to clients.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, _next) => {
  const status = error.status || 500;
  const isClientError = status >= 400 && status < 500;
  const message =
    isClientError && error.message
      ? error.message
      : "Internal server error";

  if (status >= 500) {
    console.error("[error]", req.method, req.path, error);
  }

  res.status(status).json({ error: message });
});

// --- Boot -----------------------------------------------------------------
const PORT = env.PORT;
app.listen(PORT, () => {
  console.log(`[boot] Group4 Events API listening on :${PORT} (${env.NODE_ENV})`);
});

module.exports = app;
