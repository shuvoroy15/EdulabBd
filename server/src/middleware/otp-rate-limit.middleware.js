import { createHash } from "node:crypto";

const buckets = new Map();
const WINDOW_MS = 15 * 60 * 1000;

function removeExpiredBuckets(now) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function isLimited(key, max, now) {
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, bucket);
  }

  if (bucket.count >= max) return true;
  bucket.count += 1;
  return false;
}

export function otpRateLimit({
  route,
  maxPerIp,
  maxPerEmail,
  message = "Too many requests. Please try again later.",
  genericSuccess = false,
}) {
  return (req, res, next) => {
    const now = Date.now();
    removeExpiredBuckets(now);
    const email = typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
    const ipLimited = isLimited(`${route}:ip:${req.ip}`, maxPerIp, now);
    const emailKey = email
      ? createHash("sha256").update(email).digest("hex")
      : null;
    const emailLimited = emailKey
      ? isLimited(`${route}:email:${emailKey}`, maxPerEmail, now)
      : false;

    if (!ipLimited && !emailLimited) return next();

    return res.status(genericSuccess ? 200 : 429).json({
      success: genericSuccess,
      message: genericSuccess
        ? "If an account exists with this email, a reset code will be sent."
        : message,
    });
  };
}
