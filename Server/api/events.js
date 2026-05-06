/**
 * Event routes: list, read, create, update (creator-only), delete
 * (creator-only), comment (authed users).
 *
 * Hardening over the original:
 *  - All inputs zod-validated, including coercion of integers.
 *  - Update + delete check that req.user.id matches event.CreatorId. The
 *    original allowed *any* authenticated user to mutate or delete *any*
 *    event - a critical IDOR bug.
 *  - Address geocoding errors no longer leak Nominatim internals.
 *  - Image upload failures fall back to a default banner instead of crashing.
 *  - Comment payloads no longer trust client-supplied user_fname / pic;
 *    the server resolves those from the authenticated user.
 */

const express = require("express");
const { z } = require("zod");

const prisma = require("./prisma");
const sendMail = require("./email");
const authMiddleware = require("./authMiddleware");
const { uploadImage } = require("./cloudinary");
const { geocodeAddress } = require("./geocode");
const { validate } = require("./validate");
const { env } = require("./config");

const router = express.Router();

const DEFAULT_BANNER =
  "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80";

const CATEGORIES = [
  "ARTS",
  "SCIENCE",
  "SPORTS",
  "TRAVEL",
  "FOOD",
  "MUSICS",
  "RELIGIOUS",
  "POLITICAL",
];

const createEventSchema = z.object({
  Date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  Time: z.string().regex(/^\d{2}:\d{2}$/, "Time must be HH:MM"),
  Street: z.string().trim().min(1).max(200),
  City: z.string().trim().min(1).max(100),
  State: z.string().trim().min(1).max(60),
  ZipCode: z.coerce.number().int().min(0).max(99999),
  EventTitle: z.string().trim().min(1).max(140),
  Details: z.string().trim().min(1).max(5000),
  MaximumAttendies: z.coerce.number().int().min(1).max(100000),
  category: z.enum(CATEGORIES),
  Picture: z.string().optional(),
});

const updateEventSchema = z.object({
  updates: createEventSchema.partial().extend({
    EventTitle: z.string().trim().min(1).max(140).optional(),
    Picture: z.string().optional(),
  }),
});

const commentSchema = z.object({
  Comment: z.string().trim().min(1).max(2000),
});

function combineDate(date, time) {
  // Combine YYYY-MM-DD + HH:MM into a UTC ISO string. We treat the input as
  // UTC for now; a future improvement would attach the event's timezone.
  return new Date(`${date}T${time}:00.000Z`);
}

// --- Public routes --------------------------------------------------------

router.get("/", async (_req, res, next) => {
  try {
    const events = await prisma.event.findMany({
      orderBy: { Date: "asc" },
    });
    res.json(events);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: req.params.id },
      include: { RSVPUsers: true, Comment: true, category: true },
    });
    if (!event) return res.status(404).json({ error: "Event not found." });
    res.json(event);
  } catch (err) {
    next(err);
  }
});

// --- Authenticated routes -------------------------------------------------
router.use(authMiddleware);

router.post("/", validate(createEventSchema), async (req, res, next) => {
  const data = req.body;
  try {
    const address = `${data.Street}, ${data.City}, ${data.State}, ${data.ZipCode}`;
    const geo = await geocodeAddress(address);
    if (!geo) {
      return res.status(400).json({ error: "Address not found for geocoding." });
    }

    // Resolve the creator from the auth token - never trust the client to
    // tell us who they are.
    const creator = await prisma.users.findUnique({ where: { id: req.user.id } });
    if (!creator) return res.status(401).json({ error: "Authentication required." });

    const uploadedUrl = await uploadImage(data.Picture, env.CLOUDINARY_EVENT_PRESET);

    const event = await prisma.event.create({
      data: {
        Date: combineDate(data.Date, data.Time),
        Street: data.Street,
        City: data.City,
        State: data.State,
        ZipCode: data.ZipCode,
        EventTitle: data.EventTitle,
        Details: data.Details,
        Picture: uploadedUrl || DEFAULT_BANNER,
        CreatorEmail: creator.Email,
        CreatorName: `${creator.FirstName} ${creator.LastName}`,
        MaximumAttendies: data.MaximumAttendies,
        CreatorId: creator.id,
        Latitude: geo.latitude,
        Longitude: geo.longitude,
        LocationDisplay: geo.display || address,
        category: { create: { Category: data.category } },
        RSVPUsers: {
          create: {
            User_fname: creator.FirstName,
            UserEmail: creator.Email,
            userID: creator.id,
            Userpic: creator.ProfilePic,
          },
        },
      },
      include: { category: true, RSVPUsers: true },
    });

    sendMail(event, "New Event");
    res.status(201).json(event);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/comment", validate(commentSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const event = await prisma.event.findUnique({ where: { id } });
    if (!event) return res.status(404).json({ error: "Event not found." });

    const user = await prisma.users.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(401).json({ error: "Authentication required." });

    const comment = await prisma.comment.create({
      data: {
        Event_id: id,
        User_id: user.id,
        Comment: req.body.Comment,
        User_fname: user.FirstName,
        User_pic: user.ProfilePic || "",
      },
    });
    res.status(201).json(comment);
  } catch (err) {
    next(err);
  }
});

router.put("/:id", validate(updateEventSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Event not found." });
    if (existing.CreatorId !== req.user.id) {
      return res.status(403).json({ error: "Only the creator can update this event." });
    }

    const u = req.body.updates;
    const data = {};

    if (u.EventTitle !== undefined) data.EventTitle = u.EventTitle;
    if (u.Details !== undefined) data.Details = u.Details;
    if (u.MaximumAttendies !== undefined) data.MaximumAttendies = u.MaximumAttendies;
    if (u.Picture !== undefined && u.Picture) data.Picture = u.Picture;

    // If any address component changed, re-geocode.
    const addressChanged =
      u.Street !== undefined ||
      u.City !== undefined ||
      u.State !== undefined ||
      u.ZipCode !== undefined;
    if (addressChanged) {
      const Street = u.Street ?? existing.Street;
      const City = u.City ?? existing.City;
      const State = u.State ?? existing.State;
      const ZipCode = u.ZipCode ?? existing.ZipCode;
      const address = `${Street}, ${City}, ${State}, ${ZipCode}`;
      const geo = await geocodeAddress(address);
      if (!geo) {
        return res.status(400).json({ error: "Address not found for geocoding." });
      }
      Object.assign(data, {
        Street,
        City,
        State,
        ZipCode,
        Latitude: geo.latitude,
        Longitude: geo.longitude,
        LocationDisplay: geo.display || address,
      });
    }

    if (u.Date !== undefined || u.Time !== undefined) {
      const datePart =
        u.Date ?? existing.Date.toISOString().slice(0, 10);
      const timePart =
        u.Time ?? existing.Date.toISOString().slice(11, 16);
      data.Date = combineDate(datePart, timePart);
    }

    if (u.category) {
      data.category = { update: { Category: u.category } };
    }

    const updated = await prisma.event.update({
      where: { id },
      data,
      include: { category: true },
    });

    // Notify RSVP'd users of the change.
    const rsvps = await prisma.RSVP.findMany({
      where: { eventID: id },
      select: { UserEmail: true },
    });
    const email = rsvps.map((r) => r.UserEmail).filter(Boolean);
    if (email.length > 0) sendMail({ ...updated, email }, "Update Event");

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Event not found." });
    if (existing.CreatorId !== req.user.id) {
      return res.status(403).json({ error: "Only the creator can delete this event." });
    }

    const rsvps = await prisma.RSVP.findMany({
      where: { eventID: id },
      select: { UserEmail: true },
    });
    const email = rsvps.map((r) => r.UserEmail).filter(Boolean);

    const deleted = await prisma.event.delete({ where: { id } });
    if (email.length > 0) sendMail({ ...deleted, email }, "Delete Event");

    res.json({ result: true, id: deleted.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
