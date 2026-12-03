import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";

const cloudinaryConfig = {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
};
const cloudinaryConfigured = Object.values(cloudinaryConfig).every(Boolean);

if (cloudinaryConfigured) {
  cloudinary.config({ ...cloudinaryConfig, secure: true });
}

const imageFormats = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function getCloudinaryPublicId(photoUrl) {
  if (!photoUrl || !cloudinaryConfig.cloud_name) return null;

  try {
    const url = new URL(photoUrl);
    if (url.hostname !== "res.cloudinary.com") return null;

    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] !== cloudinaryConfig.cloud_name) return null;

    const uploadIndex = parts.indexOf("upload");
    const versionIndex = parts.findIndex(
      (part, index) => index > uploadIndex && /^v\d+$/.test(part)
    );
    if (uploadIndex < 0 || versionIndex < 0) return null;

    const publicId = parts.slice(versionIndex + 1).join("/");
    if (!publicId.startsWith("edulab/profile-photos/")) return null;

    return publicId.replace(/\.[^.]+$/, "");
  } catch {
    return null;
  }
}

export const profilePhotoStorage = {
  async upload(file) {
    if (!cloudinaryConfigured) {
      const error = new Error(
        "Cloudinary profile photo storage is not configured."
      );
      error.status = 503;
      error.code = "PROFILE_PHOTO_STORAGE_NOT_CONFIGURED";
      throw error;
    }

    const format = imageFormats[file.mimetype];
    if (!format) {
      const error = new Error("Unsupported profile photo type.");
      error.status = 400;
      throw error;
    }

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "edulab/profile-photos",
          public_id: randomUUID(),
          resource_type: "image",
          format,
        },
        (error, uploaded) => {
          if (error) reject(error);
          else resolve(uploaded);
        }
      );
      stream.end(file.buffer);
    });

    return result.secure_url;
  },

  async remove(photoUrl) {
    const publicId = getCloudinaryPublicId(photoUrl);
    if (!cloudinaryConfigured || !publicId) return;

    try {
      const result = await cloudinary.uploader.destroy(publicId);
      if (!["ok", "not found"].includes(result.result)) {
        console.error("Cloudinary profile photo cleanup failed:", result);
      }
    } catch (error) {
      console.error("Cloudinary profile photo cleanup failed:", error);
    }
  },
};
