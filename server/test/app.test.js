import assert from "node:assert/strict";
import { once } from "node:events";
import jwt from "jsonwebtoken";
import test, { after, before } from "node:test";
import app from "../src/app.js";
import prisma from "../src/config/database.js";
import { profilePhotoStorage } from "../src/services/profile-photo-storage.service.js";

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});

test("health and unauthenticated auth endpoints respond safely", async () => {
  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true });

  const root = await fetch(`${baseUrl}/`);
  assert.equal(root.status, 200);
  assert.equal((await root.json()).ok, true);

  const currentUser = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(currentUser.status, 401);

  const profileUpdate = await fetch(`${baseUrl}/api/auth/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Origin: new URL(
        process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:5173"
      ).origin,
    },
    body: JSON.stringify({ fullName: "Unauthenticated Update" }),
  });
  assert.equal(profileUpdate.status, 401);

  const invalidVerification = await fetch(
    `${baseUrl}/api/auth/verify-email`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: new URL(
          process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:5173"
        ).origin,
      },
      body: JSON.stringify({}),
    }
  );
  assert.equal(invalidVerification.status, 400);

  const invalidRegistration = await fetch(
    `${baseUrl}/api/auth/register`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: new URL(
          process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:5173"
        ).origin,
      },
      body: JSON.stringify({
        fullName: "",
        email: "not-an-email",
        password: "short",
      }),
    }
  );
  assert.equal(invalidRegistration.status, 400);
});

test("state-changing requests reject untrusted browser origins", async () => {
  assert.equal(app.get("trust proxy"), 1);
  const response = await fetch(`${baseUrl}/api/auth/logout`, {
    method: "POST",
    headers: {
      Origin: "https://attacker.example",
    },
  });

  assert.equal(response.status, 403);

  const allowedOrigin = new URL(
    process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:5173"
  ).origin;
  const logout = await fetch(`${baseUrl}/api/auth/logout`, {
    method: "POST",
    headers: {
      Origin: allowedOrigin,
    },
  });

  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie"), /edulab_token=;/);
});

test("logout clears the cookie and revokes existing JWT sessions", async () => {
  const previousSecret = process.env.JWT_SECRET;
  const previousNodeEnv = process.env.NODE_ENV;
  const originalFindUnique = prisma.user.findUnique;
  const originalUpdateMany = prisma.user.updateMany;
  const secret = "logout-test-secret";
  const user = {
    id: 84,
    fullName: "Logout Test Student",
    email: "logout@example.test",
    profilePhoto: null,
    phone: null,
    studentId: "LOGOUT-84",
    semester: null,
    role: "STUDENT",
    isVerified: true,
    isActive: true,
  };
  let tokenVersion = 0;

  process.env.JWT_SECRET = secret;
  process.env.NODE_ENV = "development";
  prisma.user.findUnique = async () => ({ ...user, tokenVersion });
  prisma.user.updateMany = async ({ where, data }) => {
    assert.equal(where.id, user.id);
    assert.equal(where.tokenVersion, tokenVersion);
    assert.equal(data.tokenVersion.increment, 1);
    tokenVersion += 1;
    return { count: 1 };
  };

  try {
    const token = jwt.sign(
      { userId: user.id, role: user.role, tokenVersion: 0 },
      secret,
      { algorithm: "HS256", expiresIn: "1m" }
    );
    const cookie = `edulab_token=${token}`;
    const origin = new URL(
      process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:5173"
    ).origin;

    const beforeLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(beforeLogout.status, 200);

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Origin: origin, Cookie: cookie },
    });
    assert.equal(logout.status, 200);
    const clearedCookie = logout.headers.get("set-cookie");
    assert.match(clearedCookie, /^edulab_token=;/);
    assert.match(clearedCookie, /Path=\//i);
    assert.match(clearedCookie, /HttpOnly/i);
    assert.match(clearedCookie, /SameSite=Lax/i);
    assert.doesNotMatch(clearedCookie, /;\s*Secure(?:;|$)/i);

    const afterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(afterLogout.status, 401);
  } finally {
    prisma.user.findUnique = originalFindUnique;
    prisma.user.updateMany = originalUpdateMany;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test("OTP rate limits use the client IP forwarded by Vercel", async () => {
  const origin =
    process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:5173";
  const forwardedIp = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
  let finalStatus;

  for (let attempt = 0; attempt < 11; attempt += 1) {
    const response = await fetch(`${baseUrl}/api/auth/resend-verification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        "X-Forwarded-For": forwardedIp,
      },
      body: JSON.stringify({}),
    });
    finalStatus = response.status;
  }

  assert.equal(finalStatus, 429);
});

test("login attempts are rate limited by normalized email", async () => {
  const origin =
    process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:5173";
  const email = `login-limit-${Date.now()}@example.test`;
  let finalStatus;

  for (let attempt = 0; attempt < 11; attempt += 1) {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        "X-Forwarded-For": `198.51.100.${attempt + 1}`,
      },
      body: JSON.stringify({ email }),
    });
    finalStatus = response.status;
  }

  assert.equal(finalStatus, 429);
});

test("authenticated students can upload a Cloudinary profile photo URL", async () => {
  const previousSecret = process.env.JWT_SECRET;
  const originalFindUnique = prisma.user.findUnique;
  const originalUpdate = prisma.user.update;
  const originalUpload = profilePhotoStorage.upload;
  const originalRemove = profilePhotoStorage.remove;
  const secret = "profile-photo-test-secret";
  const user = {
    id: 52,
    fullName: "Photo Test Student",
    email: "photo@example.test",
    profilePhoto: null,
    phone: null,
    studentId: "PHOTO-52",
    semester: null,
    role: "STUDENT",
    isVerified: true,
    isActive: true,
    tokenVersion: 0,
  };
  let uploadedPhotoUrl;

  process.env.JWT_SECRET = secret;
  prisma.user.findUnique = async () => user;
  prisma.user.update = async ({ data }) => {
    uploadedPhotoUrl = data.profilePhoto;
    return { ...user, ...data };
  };
  profilePhotoStorage.upload = async () =>
    "https://res.cloudinary.com/test-cloud/image/upload/v1/edulab/profile-photos/photo.png";
  profilePhotoStorage.remove = async () => {};

  try {
    const token = jwt.sign(
      { userId: user.id, role: user.role, tokenVersion: 0 },
      secret,
      { algorithm: "HS256", expiresIn: "1m" }
    );
    const imageBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Jk8AAAAASUVORK5CYII=",
      "base64"
    );
    const form = new FormData();
    form.append(
      "profilePhoto",
      new Blob([imageBytes], { type: "image/png" }),
      "profile.png"
    );

    const upload = await fetch(`${baseUrl}/api/auth/profile/photo`, {
      method: "PATCH",
      headers: {
        Origin: new URL(
          process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:5173"
        ).origin,
        Cookie: `edulab_token=${token}`,
      },
      body: form,
    });

    assert.equal(upload.status, 200);
    const response = await upload.json();
    uploadedPhotoUrl = response.user.profilePhoto;
    assert.match(uploadedPhotoUrl, /^https:\/\/res\.cloudinary\.com\//);
  } finally {
    profilePhotoStorage.upload = originalUpload;
    profilePhotoStorage.remove = originalRemove;
    prisma.user.findUnique = originalFindUnique;
    prisma.user.update = originalUpdate;
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  }
});

test("OTP cleanup cron route requires its bearer secret", async () => {
  const previousSecret = process.env.CRON_SECRET;
  const originalVerificationDelete =
    prisma.emailVerificationToken.deleteMany;
  const originalResetDelete = prisma.passwordResetToken.deleteMany;
  prisma.emailVerificationToken.deleteMany = async () => ({ count: 2 });
  prisma.passwordResetToken.deleteMany = async () => ({ count: 3 });
  process.env.CRON_SECRET = "test-cron-secret";

  try {
    const unauthorized = await fetch(`${baseUrl}/api/cron/cleanup-otp`);
    assert.equal(unauthorized.status, 401);

    const authorized = await fetch(`${baseUrl}/api/cron/cleanup-otp`, {
      headers: { Authorization: "Bearer test-cron-secret" },
    });
    assert.equal(authorized.status, 200);
    assert.deepEqual(await authorized.json(), {
      success: true,
      deletedCount: 5,
    });
  } finally {
    prisma.emailVerificationToken.deleteMany = originalVerificationDelete;
    prisma.passwordResetToken.deleteMany = originalResetDelete;
    if (previousSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previousSecret;
  }
});
