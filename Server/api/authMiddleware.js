/**
 * JWT auth middleware.
 *
 * - Pulls a Bearer token off the Authorization header.
 * - Verifies it with the secret from config.
 * - Attaches { id } to req.user.
 *
 * Returns generic error messages so we don't help attackers distinguish
 * between "no token", "expired", and "invalid signature".
 */

const jwt = require("jsonwebtoken");
const { env } = require("./config");

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required." });
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (!decoded || !decoded.id) {
      return res.status(401).json({ error: "Invalid token." });
    }
    req.user = { id: decoded.id };
    return next();
  } catch (_err) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

module.exports = authMiddleware;
