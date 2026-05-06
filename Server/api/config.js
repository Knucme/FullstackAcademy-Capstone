/**
 * Centralised environment configuration.
 *
 * Every module that reads process.env should pull values from here so we can
 * validate them in one place and fail fast on boot if anything is missing.
 */

const REQUIRED = ["DATABASE_URL", "JWT_SECRET"];

const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: parseInt(process.env.PORT, 10) || 3000,
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "2h",
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  // Email (optional - emails will be skipped if not configured)
  SMTP_HOST: process.env.SMTP_HOST || "smtp.gmail.com",
  SMTP_PORT: parseInt(process.env.SMTP_PORT, 10) || 587,
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
  SMTP_FROM: process.env.SMTP_FROM || "Group4 Events <noreply@example.com>",
  // Cloudinary (optional - uploads fail soft if not configured)
  CLOUDINARY_NAME: process.env.CLOUDINARY_NAME || process.env.CLOUDINARYNAME,
  CLOUDINARY_API_KEY:
    process.env.CLOUDINARY_API_KEY || process.env.CLOUDINARYAPIKEY,
  CLOUDINARY_API_SECRET:
    process.env.CLOUDINARY_API_SECRET || process.env.CLOUDINARYAPISECRET,
  CLOUDINARY_PROFILE_PRESET:
    process.env.CLOUDINARY_PROFILE_PRESET || "ProfileImage",
  CLOUDINARY_EVENT_PRESET:
    process.env.CLOUDINARY_EVENT_PRESET || "EventImage",
  // Public app URL used in email templates
  APP_URL: process.env.APP_URL || "http://localhost:5173",
};

function assertEnv() {
  const missing = REQUIRED.filter((key) => !env[key]);
  if (missing.length > 0) {
    console.error(
      `[fatal] Missing required environment variable(s): ${missing.join(", ")}`
    );
    console.error(
      "        Set them in your .env file (see .env.example) or in your deploy environment."
    );
    process.exit(1);
  }

  if (env.JWT_SECRET && env.JWT_SECRET.length < 16) {
    console.warn(
      "[warn] JWT_SECRET is shorter than 16 characters. Use a long random string in production."
    );
  }
}

module.exports = { env, assertEnv };
