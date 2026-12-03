import assert from "node:assert/strict";
import test from "node:test";
import { detectImageMimeType } from "../src/middleware/upload.middleware.js";
import { otpRateLimit } from "../src/middleware/otp-rate-limit.middleware.js";
import {
  generateOtpCode,
  hashOtpCode,
  verifyOtpCode,
} from "../src/utils/token.js";
import { authCookieOptions } from "../src/utils/auth-cookie.js";
import { allSettledOrThrow } from "../src/utils/all-settled-or-throw.js";
import { resolveClientOrigins } from "../src/config/client-origin.js";
import {
  validateJwtSecret,
  validateOtpSecret,
} from "../src/config/security.js";

test("production frontend origins must be explicit HTTPS URLs", () => {
  assert.throws(
    () => resolveClientOrigins(undefined, "production"),
    /FRONTEND_URL must be configured in production/
  );
  assert.throws(
    () => resolveClientOrigins("http://library.example", "production"),
    /FRONTEND_URL URLs must use HTTPS in production/
  );
  assert.deepEqual(
    resolveClientOrigins(
      "https://library.example/path, https://admin.example",
      "production"
    ),
    ["https://library.example", "https://admin.example"]
  );
  assert.deepEqual(
    resolveClientOrigins(undefined, "development"),
    ["http://localhost:5173"]
  );
});

test("OTP secret is required and sufficiently long in production", () => {
  assert.throws(
    () => validateOtpSecret(undefined, "development"),
    /OTP_SECRET must be configured/
  );
  assert.throws(
    () => validateOtpSecret("short", "production"),
    /OTP_SECRET must contain at least 32 bytes/
  );
  assert.doesNotThrow(() => validateOtpSecret("a".repeat(32), "production"));
});

test("production JWT secrets must have sufficient length", () => {
  assert.throws(
    () => validateJwtSecret("too-short", "production"),
    /JWT_SECRET must contain at least 32 bytes in production/
  );
  assert.doesNotThrow(
    () => validateJwtSecret("a".repeat(32), "production")
  );
  assert.doesNotThrow(() => validateJwtSecret(undefined, "development"));
});

test("OTP codes use six digits and store only a timing-safe HMAC", () => {
  const previousSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "otp-helper-test-secret";
  try {
    const code = generateOtpCode();
    const hash = hashOtpCode(17, code);
    assert.match(code, /^\d{6}$/);
    assert.match(hash, /^[a-f\d]{64}$/);
    assert.equal(verifyOtpCode(17, code, hash), true);
    assert.equal(verifyOtpCode(18, code, hash), false);
    assert.equal(verifyOtpCode(17, "000000", hash), false);
  } finally {
    if (previousSecret === undefined) delete process.env.OTP_SECRET;
    else process.env.OTP_SECRET = previousSecret;
  }
});

test("OTP rate limits enforce independent IP and normalized-email quotas", () => {
  const response = () => ({
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  });
  const byIp = otpRateLimit({
    route: `test-ip-${Date.now()}`,
    maxPerIp: 1,
    maxPerEmail: 5,
  });
  const firstIpResponse = response();
  let nextCalled = false;
  byIp(
    { ip: "192.0.2.1", body: { email: "one@example.test" } },
    firstIpResponse,
    () => {
      nextCalled = true;
    }
  );
  assert.equal(nextCalled, true);
  const blockedIpResponse = response();
  byIp(
    { ip: "192.0.2.1", body: { email: "two@example.test" } },
    blockedIpResponse,
    () => assert.fail("over-limit IP should be rejected")
  );
  assert.equal(blockedIpResponse.statusCode, 429);

  const byEmail = otpRateLimit({
    route: `test-email-${Date.now()}`,
    maxPerIp: 5,
    maxPerEmail: 1,
  });
  byEmail(
    { ip: "192.0.2.2", body: { email: " Student@Example.test " } },
    response(),
    () => {}
  );
  const blockedEmailResponse = response();
  byEmail(
    { ip: "192.0.2.3", body: { email: "student@example.test" } },
    blockedEmailResponse,
    () => assert.fail("over-limit email should be rejected")
  );
  assert.equal(blockedEmailResponse.statusCode, 429);
});

test("photo uploads must match supported image file signatures", () => {
  const png = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const webp = Buffer.from("RIFF1234WEBP", "ascii");

  assert.equal(
    detectImageMimeType(Buffer.from([0xff, 0xd8, 0xff])),
    "image/jpeg"
  );
  assert.equal(detectImageMimeType(png), "image/png");
  assert.equal(detectImageMimeType(webp), "image/webp");
  assert.equal(detectImageMimeType(Buffer.from("not an image")), null);
});

test("production auth cookies use secure cross-site settings", () => {
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  try {
    assert.deepEqual(authCookieOptions(), {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
    });
  } finally {
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
  }
});

test("parallel operations finish before a failure is propagated", async () => {
  const failure = new Error("query failed");
  let siblingFinished = false;
  const sibling = new Promise((resolve) => {
    setTimeout(() => {
      siblingFinished = true;
      resolve();
    }, 10);
  });

  await assert.rejects(
    allSettledOrThrow([Promise.reject(failure), sibling]),
    (error) => error === failure && siblingFinished
  );
});
