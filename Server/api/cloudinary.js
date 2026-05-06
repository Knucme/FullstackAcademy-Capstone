/**
 * Cloudinary client.
 *
 * Uploads are optional - if Cloudinary credentials are not configured,
 * uploadImage() returns null and the caller falls back to a stock URL.
 * This makes the app deployable in environments where Cloudinary hasn't
 * been wired up yet (e.g. a recruiter cloning the repo for a quick demo).
 */

const cloudinary = require("cloudinary").v2;
const { env } = require("./config");

let configured = false;
if (env.CLOUDINARY_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
} else {
  console.warn(
    "[warn] Cloudinary not configured. Image uploads will be skipped."
  );
}

/**
 * Upload a base64 data URL to Cloudinary. Returns the secure URL on success,
 * null on failure (we never want a failed upload to take down user signup).
 */
async function uploadImage(dataUrl, preset) {
  if (!configured || !dataUrl) return null;
  try {
    const result = await cloudinary.uploader.upload(dataUrl, {
      upload_preset: preset,
    });
    return result.secure_url || null;
  } catch (err) {
    console.error("[cloudinary] upload failed:", err.message);
    return null;
  }
}

module.exports = { cloudinary, uploadImage, isConfigured: () => configured };
