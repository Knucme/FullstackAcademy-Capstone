/**
 * User routes: register, login, password-reset (OTP), profile read/update.
 *
 * Hardening over the original:
 *  - All inputs are zod-validated; nothing relies on req.body shape.
 *  - bcryptjs hashing with cost 12 (vs 10).
 *  - Login & OTP endpoints sit behind express-rate-limit.
 *  - OTP responses are always identical regardless of whether the email
 *    exists, to prevent account-enumeration. The old code returned 404 for
 *    unknown emails which let an attacker iterate over an address list.
 *  - PUT /:id and DELETE /:id now require the authenticated user to BE that
 *    id (was: any authed user could update / delete anyone).
 *  - GET / no longer dumps every user record; it requires auth and returns a
 *    minimal projection.
 *  - GET /:id returns only safe public fields unless you're the owner.
 *  - Image upload failure no longer crashes registration.
 */

const express = require("express");
const rateLimit = require("express-rate-limit");
const { z } = require("zod");

const prisma = require("./prisma");
const sendMail = require("./email");
const authMiddleware = require("./authMiddleware");
const { uploadImage } = require("./cloudinary");
const { validate } = require("./validate");
const { env } = require("./config");
const {
  hashPassword,
  verifyPassword,
  generateToken,
  safeUser,
} = require("./utilities");

const router = express.Router();

// --- Rate limiters --------------------------------------------------------
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again later." },
});

const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many OTP requests. Please try again later." },
});

// --- Schemas --------------------------------------------------------------
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email("A valid email is required.");

const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128);

const registerSchema = z.object({
  FirstName: z.string().trim().min(1).max(60),
  LastName: z.string().trim().min(1).max(60),
  Email: emailField,
  Password: passwordField,
  ZipCode: z.coerce.number().int().min(0).max(99999),
  image: z.string().optional(), // base64 data URL; optional
});

const loginSchema = z.object({
  Email: emailField,
  Password: z.string().min(1).max(128),
});

const otpGenSchema = z.object({ Email: emailField });
const otpVerifySchema = z.object({
  Email: emailField,
  OTP: z.string().trim().regex(/^\d{6}$/, "OTP must be 6 digits."),
});
const passwordResetSchema = z.object({ password: passwordField });

const updateUserSchema = z.object({
  FirstName: z.string().trim().min(1).max(60).optional(),
  LastName: z.string().trim().min(1).max(60).optional(),
  Email: emailField.optional(),
  ZipCode: z.coerce.number().int().min(0).max(99999).optional(),
});

// --- Public auth endpoints ------------------------------------------------

// Provide OTP for password reset. Always responds 200 with a generic message
// to prevent account enumeration.
router.post("/otpgen", otpLimiter, validate(otpGenSchema), async (req, res) => {
  const { Email } = req.body;
  const generic = { message: "If that email exists, an OTP has been sent." };
  try {
    const user = await prisma.users.findUnique({ where: { Email } });
    if (!user) return res.json(generic);

    // 6-digit OTP, hashed before persistence. Plaintext is only emailed.
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const hashed = await hashPassword(code);

    await prisma.OTP.upsert({
      where: { Email },
      update: { OTP: hashed },
      create: { Email, OTP: hashed },
    });

    sendMail({ Email, OTP: code }, "Send OTP");
    return res.json(generic);
  } catch (err) {
    console.error("[users/otpgen]", err);
    // Same generic response on error so we don't reveal internals.
    return res.json(generic);
  }
});

// Verify OTP and issue a short-lived password-reset token.
router.post(
  "/otpverify",
  authLimiter,
  validate(otpVerifySchema),
  async (req, res) => {
    const { Email, OTP } = req.body;
    try {
      const record = await prisma.OTP.findUnique({ where: { Email } });
      if (!record) {
        return res.status(401).json({ error: "Invalid or expired OTP." });
      }

      const ok = await verifyPassword(OTP, record.OTP);
      if (!ok) {
        return res.status(401).json({ error: "Invalid or expired OTP." });
      }

      // Burn the OTP after successful verification so it can't be reused.
      await prisma.OTP.delete({ where: { Email } }).catch(() => {});

      const user = await prisma.users.findUnique({ where: { Email } });
      if (!user) {
        return res.status(401).json({ error: "Invalid or expired OTP." });
      }

      const token = generateToken(user);
      return res.json({ token, user: safeUser(user) });
    } catch (err) {
      console.error("[users/otpverify]", err);
      return res.status(500).json({ error: "OTP verification failed." });
    }
  }
);

// Register
router.post("/register", authLimiter, validate(registerSchema), async (req, res) => {
  const { FirstName, LastName, Email, Password, ZipCode, image } = req.body;
  try {
    const existing = await prisma.users.findUnique({ where: { Email } });
    if (existing) {
      return res.status(409).json({ error: "Email is already in use." });
    }

    const hashed = await hashPassword(Password);

    // Try to upload the avatar but don't fail registration if Cloudinary is
    // unavailable - we'll just have a null ProfilePic for the user.
    const uploadedUrl = await uploadImage(image, env.CLOUDINARY_PROFILE_PRESET);

    const user = await prisma.users.create({
      data: {
        FirstName,
        LastName,
        Email,
        Password: hashed,
        ZipCode,
        ProfilePic: uploadedUrl || null,
      },
    });

    const token = generateToken(user);
    sendMail(user, "Registration");
    return res.status(201).json({ token, user: safeUser(user) });
  } catch (err) {
    console.error("[users/register]", err);
    return res.status(500).json({ error: "Registration failed." });
  }
});

// Login
router.post("/login", authLimiter, validate(loginSchema), async (req, res) => {
  const { Email, Password } = req.body;
  try {
    const user = await prisma.users.findUnique({ where: { Email } });
    // Always run a bcrypt compare even when the user isn't found, so the
    // response time stays roughly constant and timing attacks can't be used
    // to enumerate addresses.
    const dummyHash =
      "$2a$12$abcdefghijklmnopqrstuv0123456789ABCDEFGHIJKLMNOPQRSTUVWX12";
    const ok = await verifyPassword(Password, user ? user.Password : dummyHash);
    if (!user || !ok) {
      return res.status(401).json({ error: "Invalid email or password." });
    }
    const token = generateToken(user);
    return res.json({ token, user: safeUser(user) });
  } catch (err) {
    console.error("[users/login]", err);
    return res.status(500).json({ error: "Login failed." });
  }
});

// --- Authenticated routes -------------------------------------------------
router.use(authMiddleware);

// List users (minimal projection only).
router.get("/", async (_req, res, next) => {
  try {
    const users = await prisma.users.findMany({
      select: {
        id: true,
        FirstName: true,
        LastName: true,
        ProfilePic: true,
      },
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
});

// Reset password using the token issued by /otpverify (or any current login).
router.put(
  "/reset/password",
  validate(passwordResetSchema),
  async (req, res, next) => {
    try {
      const id = req.user.id;
      const hashed = await hashPassword(req.body.password);
      const updated = await prisma.users.update({
        where: { id },
        data: { Password: hashed },
      });
      sendMail(updated, "Password Reset Complete");
      res.json(safeUser(updated));
    } catch (err) {
      next(err);
    }
  }
);

// Get a single user. Public-ish: only the owner sees Email/ZipCode.
router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await prisma.users.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found." });
    if (req.user.id === id) {
      return res.json(safeUser(user));
    }
    return res.json({
      id: user.id,
      FirstName: user.FirstName,
      LastName: user.LastName,
      ProfilePic: user.ProfilePic,
    });
  } catch (err) {
    next(err);
  }
});

// Events created by a given user.
router.get("/:userId/events", async (req, res, next) => {
  try {
    const { userId } = req.params;
    const events = await prisma.event.findMany({
      where: { CreatorId: userId },
      orderBy: { Date: "asc" },
    });
    res.json(events);
  } catch (err) {
    next(err);
  }
});

// Update a user - only the user themselves.
router.put("/:id", validate(updateUserSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (req.user.id !== id) {
      return res.status(403).json({ error: "Forbidden." });
    }
    const updated = await prisma.users.update({
      where: { id },
      data: req.body,
    });
    res.json(safeUser(updated));
  } catch (err) {
    next(err);
  }
});

// Delete a user - only the user themselves.
router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (req.user.id !== id) {
      return res.status(403).json({ error: "Forbidden." });
    }
    await prisma.users.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
