import {
  randomInt,
  createHmac,
  timingSafeEqual,
} from "node:crypto";

function codePepper() {
  const secret = process.env.OTP_SECRET;

  if (!secret) {
    throw new Error("OTP_SECRET is not configured.");
  }

  return secret;
}

function computeCodeHash(userId, code) {
  return createHmac("sha256", codePepper())
    .update(`${userId}:${code}`)
    .digest("hex");
}

export function generateOtpCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashOtpCode(userId, code) {
  return computeCodeHash(userId, code);
}

export function verifyOtpCode(userId, code, stored) {
  if (typeof stored !== "string" || !/^[a-f\d]{64}$/i.test(stored)) {
    return false;
  }

  const actual = Buffer.from(stored, "hex");
  const expected = Buffer.from(computeCodeHash(userId, code), "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}