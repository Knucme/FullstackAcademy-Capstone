/**
 * Transactional email sender (nodemailer / SMTP).
 *
 * Hardening compared to the original:
 *  - SMTP credentials come from env vars; nothing is hardcoded.
 *  - The transporter is created once and reused.
 *  - All template strings use safe HTML escaping for user-controlled fields.
 *  - When SMTP isn't configured the sender becomes a no-op (logs only) so
 *    local dev / Render free tier without SMTP still works end-to-end.
 *  - Recipients must always be on the BCC line so we never accidentally leak
 *    one user's address to another.
 */

const nodemailer = require("nodemailer");
const { env } = require("./config");

const TEAM_NAME = "Group4 Events Team";

// Build the transporter lazily so importing this file in tests / scripts
// doesn't immediately try to dial SMTP.
let transporter = null;
function getTransporter() {
  if (transporter) return transporter;
  if (!env.SMTP_USER || !env.SMTP_PASS) return null;

  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
}

// Minimal HTML escape for any string we drop into a template. This is the
// last line of defence against an attacker registering with a name like
// "<script>..." and getting it echoed into someone's inbox.
function esc(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildMessage(action, payload) {
  const appUrl = env.APP_URL;
  switch (action) {
    case "Registration":
      return {
        subject: "Welcome to Group4 Events",
        to: payload.Email,
        html: `
          <p><strong>Hi ${esc(payload.FirstName)},</strong></p>
          <p>Welcome aboard! Your account is ready - find local events at
             <a href="${esc(appUrl)}">${esc(appUrl)}</a>.</p>
          <p>${TEAM_NAME}</p>`,
      };
    case "New Event":
      return {
        subject: "Your event was created",
        to: payload.CreatorEmail,
        html: `
          <p><strong>Hi ${esc(payload.CreatorName)},</strong></p>
          <p>Your event has been published.</p>
          <p><strong>Event:</strong> ${esc(payload.EventTitle)}<br/>
             <strong>Where:</strong> ${esc(payload.LocationDisplay)}<br/>
             <strong>When:</strong> ${esc(payload.Date)}</p>
          <p>${TEAM_NAME}</p>`,
      };
    case "Update Event":
      return {
        subject: "An event you RSVP'd to was updated",
        to: payload.email,
        html: `
          <p><strong>Hi,</strong></p>
          <p>An event you RSVP'd to has changed.</p>
          <p><strong>Event:</strong> ${esc(payload.EventTitle)}<br/>
             <strong>Where:</strong> ${esc(payload.LocationDisplay)}<br/>
             <strong>When:</strong> ${esc(payload.Date)}</p>
          <p>${TEAM_NAME}</p>`,
      };
    case "Delete Event":
      return {
        subject: "Event cancelled",
        to: payload.email,
        html: `
          <p><strong>Hi,</strong></p>
          <p>An event you RSVP'd to has been cancelled.</p>
          <p><strong>Event:</strong> ${esc(payload.EventTitle)}</p>
          <p>${TEAM_NAME}</p>`,
      };
    case "RSVP Received":
      return {
        subject: "RSVP confirmed",
        to: payload.UserEmail,
        html: `
          <p><strong>Hi ${esc(payload.User_fname)},</strong></p>
          <p>Your RSVP for <strong>${esc(payload.EventTitle)}</strong> has been received.</p>
          <p>${TEAM_NAME}</p>`,
      };
    case "RSVP Cancelled":
      return {
        subject: "RSVP cancelled",
        to: payload.UserEmail,
        html: `
          <p><strong>Hi ${esc(payload.User_fname)},</strong></p>
          <p>Your RSVP for <strong>${esc(payload.EventTitle)}</strong> has been cancelled.</p>
          <p>${TEAM_NAME}</p>`,
      };
    case "Send OTP":
      return {
        subject: "Your password-reset code",
        to: payload.Email,
        html: `
          <p><strong>Hi,</strong></p>
          <p>Your one-time code is <strong>${esc(payload.OTP)}</strong>.
             It expires in 10 minutes.</p>
          <p>If you didn't request this, you can ignore the message.</p>
          <p>${TEAM_NAME}</p>`,
      };
    case "Password Reset Complete":
      return {
        subject: "Your password was changed",
        to: payload.Email,
        html: `
          <p><strong>Hi,</strong></p>
          <p>Your password was just changed. If this wasn't you, please contact us immediately.</p>
          <p>${TEAM_NAME}</p>`,
      };
    default:
      return null;
  }
}

async function sendMail(payload, action) {
  const tx = getTransporter();
  if (!tx) {
    console.log(`[email] SMTP not configured; skipping "${action}"`);
    return false;
  }

  const msg = buildMessage(action, payload);
  if (!msg || !msg.to) return false;

  try {
    await tx.sendMail({
      from: env.SMTP_FROM,
      bcc: msg.to,
      subject: msg.subject,
      text: "Group4 Events notification",
      html: msg.html,
    });
    return true;
  } catch (err) {
    console.error(`[email] "${action}" failed:`, err.message);
    return false;
  }
}

module.exports = sendMail;
