/**
 * Top-level API router. Mounts feature routers under /api/<resource>.
 */

const express = require("express");

const usersRouter = require("./users");
const eventsRouter = require("./events");
const rsvpRouter = require("./rsvp");
const geocodeRouter = require("./geocode");

const apiRouter = express.Router();

apiRouter.get("/", (_req, res) => {
  res.json({
    name: "Group4 Events API",
    routes: {
      users: "/api/users",
      events: "/api/events",
      rsvp: "/api/rsvp",
      geocode: "/api/geocode",
    },
  });
});

apiRouter.use("/users", usersRouter);
apiRouter.use("/events", eventsRouter);
apiRouter.use("/rsvp", rsvpRouter);
apiRouter.use("/geocode", geocodeRouter);

module.exports = apiRouter;
