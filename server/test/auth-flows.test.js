import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import test from "node:test";
import prisma from "../src/config/database.js";
import {
  forgotPassword,
  loginStudent,
  registerStudent,
  resendVerificationEmail,
  resetPassword,
  updateProfile,
  updateProfilePhoto,
  verifyStudentEmail,
} from "../src/controllers/auth.controller.js";
import { authenticateUser } from "../src/middleware/auth.middleware.js";
import { profilePhotoStorage } from "../src/services/profile-photo-storage.service.js";
import { hashOtpCode } from "../src/utils/token.js";

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    cookies: [],
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    cookie(name, value, options) {
      this.cookies.push({ name, value, options });
      return this;
    },
  };
}

function replace(target, key, implementation) {
  const original = target[key];
  target[key] = implementation;
  return () => {
    target[key] = original;
  };
}

function setEnvironment(values) {
  const previous = Object.fromEntries(
    Object.keys(values).map((key) => [key, process.env[key]])
  );
  for (const [key, value] of Object.entries(values)) {
    if (value === null) delete process.env[key];
    else process.env[key] = value;
  }
  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

const userFixture = (overrides = {}) => ({
  id: 12,
  fullName: "Test Student",
  email: "student@example.test",
  passwordHash: "unused",
  profilePhoto: null,
  phone: "555-0123",
  studentId: "STU-12",
  semester: "2nd Semester",
  role: "STUDENT",
  isVerified: false,
  isActive: true,
  tokenVersion: 0,
  ...overrides,
});

test("registration creates an unverified user and reports delivery failure", async () => {
  const restoreEnvironment = setEnvironment({
    OTP_SECRET: "otp-test-secret",
    BREVO_SMTP_USER: null,
    BREVO_SMTP_PASS: null,
    EMAIL_FROM_ADDRESS: null,
  });
  let createdToken;
  let createdUser = false;
  let createdUserData;
  const restoreFindUnique = replace(prisma.user, "findUnique", async () => null);
  const restoreTransaction = replace(prisma, "$transaction", async (callback) =>
    callback({
      user: {
        create: async ({ data }) => {
          createdUser = true;
          createdUserData = data;
          return {
            id: 61,
            fullName: data.fullName,
            email: data.email,
            profilePhoto: data.profilePhoto,
            studentId: data.studentId,
            semester: data.semester,
            role: data.role,
            isVerified: data.isVerified,
            createdAt: new Date(),
          };
        },
      },
      emailVerificationToken: {
        create: async ({ data }) => {
          createdToken = data;
        },
      },
    })
  );
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    const response = createResponse();
    await registerStudent(
      {
        body: {
          fullName: "New Student",
          email: " NEW.STUDENT@example.test ",
          password: "student-password-123",
        },
      },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(createdUser, true);
    assert.notEqual(createdUserData.passwordHash, "student-password-123");
    assert.equal(
      await bcrypt.compare("student-password-123", createdUserData.passwordHash),
      true
    );
    assert.equal(createdToken.codeHash.length, 64);
    assert.equal(createdToken.expiresAt.getTime() - Date.now() <= 600_000, true);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.accountCreated, true);
    assert.match(response.body.message, /account was created/i);
  } finally {
    console.error = originalConsoleError;
    restoreTransaction();
    restoreFindUnique();
    restoreEnvironment();
  }
});

test("resend verification creates a fresh hashed code and reports mail failure", async () => {
  const user = userFixture({ id: Date.now(), isVerified: false });
  const restoreEnvironment = setEnvironment({
    OTP_SECRET: "otp-test-secret",
    BREVO_SMTP_USER: null,
    BREVO_SMTP_PASS: null,
    EMAIL_FROM_ADDRESS: null,
  });
  let createdToken;
  const restoreUser = replace(prisma.user, "findUnique", async () => user);
  const restoreVerificationFind = replace(
    prisma.emailVerificationToken,
    "findFirst",
    async () => null
  );
  const restoreResetFind = replace(
    prisma.passwordResetToken,
    "findFirst",
    async () => null
  );
  const restoreTransaction = replace(prisma, "$transaction", async (callback) =>
    callback({
      emailVerificationToken: {
        deleteMany: async () => ({ count: 0 }),
        create: async ({ data }) => {
          createdToken = data;
          return { id: 1 };
        },
      },
    })
  );
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    const response = createResponse();
    await resendVerificationEmail(
      { body: { email: user.email.toUpperCase() } },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 503);
    assert.equal(createdToken.codeHash.length, 64);
    assert.ok(createdToken.expiresAt > new Date());
    assert.match(response.body.message, /unable to send/i);
  } finally {
    console.error = originalConsoleError;
    restoreTransaction();
    restoreResetFind();
    restoreVerificationFind();
    restoreUser();
    restoreEnvironment();
  }
});

test("registration explains which Cloudinary settings are missing", async () => {
  const restoreEnvironment = setEnvironment({ OTP_SECRET: "otp-test-secret" });
  const restoreFindUnique = replace(prisma.user, "findUnique", async () => null);
  const restoreUpload = replace(profilePhotoStorage, "upload", async () => {
    const error = new Error("Cloudinary profile photo storage is not configured.");
    error.status = 503;
    error.code = "PROFILE_PHOTO_STORAGE_NOT_CONFIGURED";
    throw error;
  });

  try {
    const response = createResponse();
    await registerStudent(
      {
        body: {
          fullName: "Photo Student",
          email: "photo-student@example.test",
          password: "student-password-123",
        },
        file: { mimetype: "image/png", buffer: Buffer.from("image") },
      },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 503);
    assert.match(response.body.message, /CLOUDINARY_CLOUD_NAME/);
    assert.match(response.body.message, /CLOUDINARY_API_KEY/);
    assert.match(response.body.message, /CLOUDINARY_API_SECRET/);
  } finally {
    restoreUpload();
    restoreFindUnique();
    restoreEnvironment();
  }
});

test("registration persists the uploaded Cloudinary photo URL", async () => {
  const photoUrl =
    "https://res.cloudinary.com/test-cloud/image/upload/v1/edulab/profile-photos/registration.png";
  const restoreEnvironment = setEnvironment({
    OTP_SECRET: "otp-test-secret",
    BREVO_SMTP_USER: null,
    BREVO_SMTP_PASS: null,
    EMAIL_FROM_ADDRESS: null,
  });
  const restoreFindUnique = replace(prisma.user, "findUnique", async () => null);
  const restoreUpload = replace(
    profilePhotoStorage,
    "upload",
    async () => photoUrl
  );
  let persistedPhotoUrl;
  const restoreTransaction = replace(prisma, "$transaction", async (callback) =>
    callback({
      user: {
        create: async ({ data }) => {
          persistedPhotoUrl = data.profilePhoto;
          return {
            id: 62,
            fullName: data.fullName,
            email: data.email,
            profilePhoto: data.profilePhoto,
            studentId: data.studentId,
            semester: data.semester,
            role: data.role,
            isVerified: data.isVerified,
            createdAt: new Date(),
          };
        },
      },
      emailVerificationToken: {
        create: async () => ({ id: 1 }),
      },
    })
  );
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    const response = createResponse();
    await registerStudent(
      {
        body: {
          fullName: "Photo Registration Student",
          email: "photo-registration@example.test",
          password: "student-password-123",
        },
        file: { mimetype: "image/png", buffer: Buffer.from("image") },
      },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(persistedPhotoUrl, photoUrl);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.accountCreated, true);
  } finally {
    console.error = originalConsoleError;
    restoreTransaction();
    restoreUpload();
    restoreFindUnique();
    restoreEnvironment();
  }
});

test("five incorrect verification codes lock the code without verifying the user", async () => {
  const restoreEnvironment = setEnvironment({ OTP_SECRET: "otp-test-secret" });
  const user = userFixture();
  const record = {
    id: 7,
    userId: user.id,
    codeHash: hashOtpCode(user.id, "123456"),
    expiresAt: new Date(Date.now() + 60_000),
    usedAt: null,
    attempts: 0,
    createdAt: new Date(),
  };
  let attemptsStored = 0;
  let updateCalls = 0;
  const restoreUser = replace(prisma.user, "findUnique", async () => user);
  const restoreFind = replace(
    prisma.emailVerificationToken,
    "findFirst",
    async () => ({ ...record, attempts: attemptsStored })
  );
  const restoreUpdate = replace(
    prisma.emailVerificationToken,
    "updateMany",
    async ({ data }) => {
      updateCalls += 1;
      attemptsStored += data.attempts.increment;
      return { count: 1 };
    }
  );

  try {
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const response = createResponse();
      await verifyStudentEmail(
        { body: { email: " STUDENT@example.test ", code: "000000" } },
        response,
        (error) => {
          throw error;
        }
      );
      assert.equal(response.statusCode, attempt === 5 ? 429 : 400);
      assert.equal(attemptsStored, attempt);
    }

    const locked = createResponse();
    await verifyStudentEmail(
      { body: { email: user.email, code: "123456" } },
      locked,
      (error) => {
        throw error;
      }
    );
    assert.equal(locked.statusCode, 429);
    assert.match(locked.body.message, /too many incorrect attempts/i);
    assert.equal(updateCalls, 5);
  } finally {
    restoreUpdate();
    restoreFind();
    restoreUser();
    restoreEnvironment();
  }
});

test("verification atomically consumes a correct code and cannot reuse it", async () => {
  const restoreEnvironment = setEnvironment({ OTP_SECRET: "otp-test-secret" });
  const user = userFixture();
  const record = {
    id: 8,
    userId: user.id,
    codeHash: hashOtpCode(user.id, "004217"),
    expiresAt: new Date(Date.now() + 60_000),
    usedAt: null,
    attempts: 0,
    createdAt: new Date(),
  };
  let userVerified = false;
  let consumed = false;
  const restoreUserFind = replace(prisma.user, "findUnique", async () => user);
  const restoreRecord = replace(
    prisma.emailVerificationToken,
    "findFirst",
    async () => (record.usedAt ? null : record)
  );
  const restoreTransaction = replace(prisma, "$transaction", async (callback) =>
    callback({
      emailVerificationToken: {
        updateMany: async ({ where, data }) => {
          assert.equal(where.id, record.id);
          assert.equal(where.attempts.lt, 5);
          assert.ok(data.usedAt instanceof Date);
          record.usedAt = data.usedAt;
          consumed = true;
          return { count: 1 };
        },
      },
      user: {
        update: async ({ where, data }) => {
          assert.equal(where.id, user.id);
          assert.equal(data.isVerified, true);
          userVerified = true;
        },
      },
    })
  );

  try {
    const success = createResponse();
    await verifyStudentEmail(
      { body: { email: user.email, code: "004217" } },
      success,
      (error) => {
        throw error;
      }
    );
    assert.equal(success.statusCode, 200);
    assert.equal(consumed, true);
    assert.equal(userVerified, true);

    const reused = createResponse();
    await verifyStudentEmail(
      { body: { email: user.email, code: "004217" } },
      reused,
      (error) => {
        throw error;
      }
    );
    assert.equal(reused.statusCode, 400);
    assert.match(reused.body.message, /invalid or expired/i);
  } finally {
    restoreTransaction();
    restoreRecord();
    restoreUserFind();
    restoreEnvironment();
  }
});

test("expired verification codes return a clear expiry message without an attempt", async () => {
  const restoreEnvironment = setEnvironment({ OTP_SECRET: "otp-test-secret" });
  const user = userFixture();
  const record = {
    id: 9,
    userId: user.id,
    codeHash: hashOtpCode(user.id, "123456"),
    expiresAt: new Date(Date.now() - 1),
    usedAt: null,
    attempts: 0,
    createdAt: new Date(),
  };
  let updateCalled = false;
  const restoreUser = replace(prisma.user, "findUnique", async () => user);
  const restoreFind = replace(
    prisma.emailVerificationToken,
    "findFirst",
    async () => record
  );
  const restoreUpdate = replace(
    prisma.emailVerificationToken,
    "updateMany",
    async () => {
      updateCalled = true;
      return { count: 0 };
    }
  );

  try {
    const response = createResponse();
    await verifyStudentEmail(
      { body: { email: user.email, code: "000000" } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /code has expired/i);
    assert.equal(updateCalled, false);
  } finally {
    restoreUpdate();
    restoreFind();
    restoreUser();
    restoreEnvironment();
  }
});

test("password reset uses email and code, changes the password, and invalidates sessions", async () => {
  const restoreEnvironment = setEnvironment({ OTP_SECRET: "otp-test-secret" });
  const user = userFixture({ isVerified: true });
  const record = {
    id: 10,
    userId: user.id,
    codeHash: hashOtpCode(user.id, "901237"),
    expiresAt: new Date(Date.now() + 60_000),
    usedAt: null,
    attempts: 0,
    createdAt: new Date(),
  };
  let passwordHash;
  let versionRevoked = false;
  let otherCodesInvalidated = false;
  const restoreUser = replace(prisma.user, "findUnique", async () => user);
  const restoreFind = replace(
    prisma.passwordResetToken,
    "findFirst",
    async () => (record.usedAt ? null : record)
  );
  const restoreAttempt = replace(
    prisma.passwordResetToken,
    "updateMany",
    async ({ where, data }) => {
      if (data.attempts) {
        record.attempts += 1;
        return { count: 1 };
      }
      if (where.id === record.id) {
        record.usedAt = data.usedAt;
        return { count: 1 };
      }
      otherCodesInvalidated = true;
      return { count: 0 };
    }
  );
  const restoreTransaction = replace(prisma, "$transaction", async (callback) =>
    callback({
      passwordResetToken: prisma.passwordResetToken,
      user: {
        update: async ({ data }) => {
          passwordHash = data.passwordHash;
          versionRevoked = data.tokenVersion.increment === 1;
        },
      },
    })
  );

  try {
    const wrong = createResponse();
    await resetPassword(
      {
        body: {
          email: user.email,
          code: "000000",
          newPassword: "updated-password-456",
        },
      },
      wrong,
      (error) => {
        throw error;
      }
    );
    assert.equal(wrong.statusCode, 400);
    assert.equal(record.attempts, 1);
    assert.equal(passwordHash, undefined);

    const success = createResponse();
    await resetPassword(
      {
        body: {
          email: user.email.toUpperCase(),
          code: "901237",
          newPassword: "updated-password-456",
        },
      },
      success,
      (error) => {
        throw error;
      }
    );
    assert.equal(success.statusCode, 200);
    assert.equal(await bcrypt.compare("updated-password-456", passwordHash), true);
    assert.equal(versionRevoked, true);
    assert.equal(otherCodesInvalidated, true);

    const reused = createResponse();
    await resetPassword(
      {
        body: {
          email: user.email,
          code: "901237",
          newPassword: "another-password-789",
        },
      },
      reused,
      (error) => {
        throw error;
      }
    );
    assert.equal(reused.statusCode, 400);
  } finally {
    restoreTransaction();
    restoreAttempt();
    restoreFind();
    restoreUser();
    restoreEnvironment();
  }
});

test("forgot-password returns one generic message for unknown accounts", async () => {
  const restoreUser = replace(prisma.user, "findUnique", async () => null);

  try {
    const response = createResponse();
    await forgotPassword(
      { body: { email: " UNKNOWN@example.test " } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, {
      success: true,
      message: "If an account exists with this email, a reset code will be sent.",
    });
  } finally {
    restoreUser();
  }
});

test("forgot-password logs delivery failure while preserving its generic response", async () => {
  const user = userFixture({
    id: Date.now(),
    isVerified: true,
    isActive: true,
  });
  const restoreEnvironment = setEnvironment({
    OTP_SECRET: "otp-test-secret",
    BREVO_SMTP_USER: null,
    BREVO_SMTP_PASS: null,
    EMAIL_FROM_ADDRESS: null,
  });
  const restoreUser = replace(prisma.user, "findUnique", async () => user);
  const restoreVerificationFind = replace(
    prisma.emailVerificationToken,
    "findFirst",
    async () => null
  );
  const restoreResetFind = replace(
    prisma.passwordResetToken,
    "findFirst",
    async () => null
  );
  const restoreTransaction = replace(prisma, "$transaction", async (callback) =>
    callback({
      passwordResetToken: {
        deleteMany: async () => ({ count: 0 }),
        create: async () => ({ id: 1 }),
      },
    })
  );
  const originalConsoleError = console.error;
  const loggedErrors = [];
  console.error = (...args) => loggedErrors.push(args);

  try {
    const response = createResponse();
    await forgotPassword(
      { body: { email: user.email } },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.success, true);
    assert.match(loggedErrors[0][0], /password reset email delivery failed/i);
  } finally {
    console.error = originalConsoleError;
    restoreTransaction();
    restoreResetFind();
    restoreVerificationFind();
    restoreUser();
    restoreEnvironment();
  }
});

test("login blocks unverified users with the frontend's exact message", async () => {
  const restoreEnvironment = setEnvironment({ JWT_SECRET: "test-jwt-secret" });
  const password = "test-password-123";
  const user = userFixture({
    passwordHash: await bcrypt.hash(password, 4),
    isVerified: false,
  });
  const restoreFind = replace(prisma.user, "findUnique", async () => user);

  try {
    const response = createResponse();
    await loginStudent(
      { body: { email: user.email.toUpperCase(), password } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 403);
    assert.equal(
      response.body.message,
      "Please verify your email before logging in."
    );
  } finally {
    restoreFind();
    restoreEnvironment();
  }
});

test("login sessions authenticate and are versioned", async () => {
  const restoreEnvironment = setEnvironment({ JWT_SECRET: "unit-test-secret" });
  const password = "test-password-123";
  const user = userFixture({
    passwordHash: await bcrypt.hash(password, 4),
    isVerified: true,
  });
  const restoreFind = replace(prisma.user, "findUnique", async () => user);

  try {
    const response = createResponse();
    await loginStudent(
      { body: { email: user.email, password } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.user.phone, user.phone);
    assert.equal("passwordHash" in response.body.user, false);
    assert.equal("tokenVersion" in response.body.user, false);
    const cookie = response.cookies.find(({ name }) => name === "edulab_token");
    assert.deepEqual(cookie.options, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
      maxAge: 24 * 60 * 60 * 1000,
    });
    const request = { cookies: { edulab_token: cookie.value } };
    const authResponse = createResponse();
    let nextCalled = false;
    await authenticateUser(request, authResponse, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.equal(request.user.id, user.id);
    assert.equal("tokenVersion" in request.user, false);
  } finally {
    restoreFind();
    restoreEnvironment();
  }
});

test("profile updates trim fields and do not accept role changes", async () => {
  const restoreUpdate = replace(prisma.user, "update", async ({ where, data }) => {
    assert.equal(where.id, 23);
    assert.deepEqual(data, {
      fullName: "Student Name",
      studentId: null,
      semester: "3rd Semester",
      phone: "555-0123",
    });
    return { id: 23, ...data, role: "STUDENT" };
  });

  try {
    const response = createResponse();
    await updateProfile(
      {
        user: { id: 23 },
        body: {
          fullName: "  Student Name ",
          studentId: "",
          semester: " 3rd Semester ",
          phone: " 555-0123 ",
          role: "ADMIN",
        },
      },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.user.role, "STUDENT");
  } finally {
    restoreUpdate();
  }
});

test("profile photo update explains missing Cloudinary configuration", async () => {
  const restoreUpload = replace(profilePhotoStorage, "upload", async () => {
    const error = new Error("Cloudinary profile photo storage is not configured.");
    error.status = 503;
    error.code = "PROFILE_PHOTO_STORAGE_NOT_CONFIGURED";
    throw error;
  });
  const restoreRemove = replace(profilePhotoStorage, "remove", async () => {});

  try {
    const response = createResponse();
    await updateProfilePhoto(
      {
        user: { id: 31, profilePhoto: null },
        file: { mimetype: "image/png", buffer: Buffer.from("image") },
      },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 503);
    assert.match(response.body.message, /CLOUDINARY_CLOUD_NAME/);
    assert.match(response.body.message, /CLOUDINARY_API_KEY/);
    assert.match(response.body.message, /CLOUDINARY_API_SECRET/);
  } finally {
    restoreRemove();
    restoreUpload();
  }
});
