/**
 * RSVP routes - join, list mine, cancel.
 *
 * Hardening over the original:
 *  - User identity is taken from the JWT, never trusted from the body. The
 *    original passed User_fname / UserEmail / ProfilePic from the client and
 *    persisted them, letting anyone post an RSVP under any name.
 *  - Capacity check before insert so we don't oversell an event.
 *  - Returns a stable shape from cancel so the client can act on it.
 */

const express = require("express");
const prisma = require("./prisma");
const sendMail = require("./email");
const authMiddleware = require("./authMiddleware");

const router = express.Router();

// All RSVP endpoints require authentication.
router.use(authMiddleware);

// Join an event.
router.post("/:eventId", async (req, res, next) => {
  const { eventId } = req.params;
  const userId = req.user.id;
  try {
    const [event, user] = await Promise.all([
      prisma.event.findUnique({
        where: { id: eventId },
        include: { _count: { select: { RSVPUsers: true } } },
      }),
      prisma.users.findUnique({ where: { id: userId } }),
    ]);
    if (!event) return res.status(404).json({ error: "Event not found." });
    if (!user) return res.status(401).json({ error: "Authentication required." });
    if (event._count.RSVPUsers >= event.MaximumAttendies) {
      return res.status(409).json({ error: "Event is full." });
    }

    const rsvp = await prisma.RSVP.create({
      data: {
        userID: userId,
        eventID: eventId,
        User_fname: user.FirstName,
        UserEmail: user.Email,
        Userpic: user.ProfilePic,
      },
    });

    sendMail({ ...rsvp, EventTitle: event.EventTitle }, "RSVP Received");
    res.status(201).json(rsvp);
  } catch (err) {
    // Unique constraint violation = already RSVP'd.
    if (err.code === "P2002") {
      return res.status(409).json({ error: "Already RSVP'd to this event." });
    }
    next(err);
  }
});

// List the current user's RSVPs (with their associated events).
router.get("/", async (req, res, next) => {
  try {
    const rsvps = await prisma.RSVP.findMany({
      where: { userID: req.user.id },
      include: { event: true },
    });
    res.json(rsvps);
  } catch (err) {
    next(err);
  }
});

// Cancel an RSVP.
router.delete("/:eventId", async (req, res, next) => {
  const { eventId } = req.params;
  const userId = req.user.id;
  try {
    const event = await prisma.event.findUnique({ where: { id: eventId } });

    const result = await prisma.RSVP.delete({
      where: { userID_eventID: { userID: userId, eventID: eventId } },
    });

    if (event && result.UserEmail) {
      sendMail(
        { ...result, EventTitle: event.EventTitle },
        "RSVP Cancelled"
      );
    }
    res.json({ ...result, eventID: result.eventID });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ error: "RSVP not found." });
    }
    next(err);
  }
});

module.exports = router;
