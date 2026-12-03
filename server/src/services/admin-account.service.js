import bcrypt from "bcryptjs";
import prisma from "../config/database.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Creates the library admin account (or promotes an existing user to admin).
//
// - New email: a verified ADMIN account is created.
// - Existing email: the account is promoted to ADMIN and verified, but its
//   password is only changed when resetPassword is true.
export async function ensureAdminAccount({
  email,
  password,
  fullName,
  resetPassword = false,
}) {
  const normalizedEmail = String(email || "").trim().toLowerCase();

  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    throw new Error("ADMIN_EMAIL must be a valid email address.");
  }

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, role: true, isVerified: true, isActive: true },
  });

  if (!existing) {
    const rawPassword = String(password || "");

    if (
      rawPassword.length < 8 ||
      Buffer.byteLength(rawPassword, "utf8") > 72
    ) {
      throw new Error(
        "ADMIN_PASSWORD must be 8-72 characters (at most 72 bytes)."
      );
    }

    const user = await prisma.user.create({
      data: {
        fullName: String(fullName || "Library Admin").trim().slice(0, 150),
        email: normalizedEmail,
        passwordHash: await bcrypt.hash(rawPassword, 12),
        role: "ADMIN",
        isVerified: true,
        isActive: true,
      },
      select: { id: true },
    });

    return { action: "created", id: user.id, email: normalizedEmail };
  }

  const data = {};

  if (existing.role !== "ADMIN") data.role = "ADMIN";
  if (!existing.isVerified) data.isVerified = true;
  if (!existing.isActive) data.isActive = true;

  if (resetPassword) {
    const rawPassword = String(password || "");

    if (
      rawPassword.length < 8 ||
      Buffer.byteLength(rawPassword, "utf8") > 72
    ) {
      throw new Error(
        "The new admin password must be 8-72 characters (at most 72 bytes)."
      );
    }

    data.passwordHash = await bcrypt.hash(rawPassword, 12);
    // Signs out any session that was using the old password.
    data.tokenVersion = { increment: 1 };
  }

  if (Object.keys(data).length === 0) {
    return { action: "unchanged", id: existing.id, email: normalizedEmail };
  }

  await prisma.user.update({ where: { id: existing.id }, data });

  return { action: "updated", id: existing.id, email: normalizedEmail };
}

// Called once when the API starts. Does nothing unless ADMIN_EMAIL is set.
export async function ensureAdminFromEnvironment() {
  const email = process.env.ADMIN_EMAIL;

  if (!email) return null;

  try {
    const result = await ensureAdminAccount({
      email,
      password: process.env.ADMIN_PASSWORD,
      fullName: process.env.ADMIN_NAME,
    });

    if (result.action !== "unchanged") {
      console.log(`Admin account ${result.action}: ${result.email}`);
    }

    return result;
  } catch (error) {
    // A wrong admin setting must not stop the whole library from running.
    console.error("Admin account setup skipped:", error.message);
    return null;
  }
}
