/**
 * Single shared PrismaClient instance.
 *
 * Creating one PrismaClient per file (the original pattern) opens a fresh
 * connection pool from each module, exhausts Postgres connections under load,
 * and produces "too many clients already" errors on Render's free Postgres
 * tier. This module exports a singleton.
 */

const { PrismaClient } = require("@prisma/client");

const prisma = global.__prisma || new PrismaClient({
  log: process.env.NODE_ENV === "production" ? ["error"] : ["error", "warn"],
});

if (process.env.NODE_ENV !== "production") {
  global.__prisma = prisma;
}

module.exports = prisma;
