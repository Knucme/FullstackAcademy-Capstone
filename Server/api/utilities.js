/**
 * Auth / user utility helpers shared across routes.
 *
 * bcryptjs is used in place of bcrypt so the server builds cleanly on every
 * Render runtime without native compilation surprises.
 */

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("./prisma");
const { env } = require("./config");

const SALT_ROUNDS = 12;

async function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

async function verifyPassword(password, hash) {
  if (!password || !hash) return false;
  return bcrypt.compare(password, hash);
}

function generateToken(user) {
  return jwt.sign({ id: user.id }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function safeUser(user) {
  if (!user) return null;
  // Strip any sensitive field before sending a user object back to the client.
  const { Password: _ignored, ...rest } = user;
  return rest;
}

async function getUserById(id) {
  return prisma.users.findUnique({ where: { id } });
}

async function getUserByEmail(email) {
  return prisma.users.findUnique({ where: { Email: email } });
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateToken,
  safeUser,
  getUserById,
  getUserByEmail,
};
