import bcrypt from "bcryptjs";
import prisma from "../config/database.js";
import jwt from "jsonwebtoken";

import {
  generateOtpCode,
  hashOtpCode,
  verifyOtpCode,
} from "../utils/token.js";
import { authCookieOptions } from "../utils/auth-cookie.js";
import { allSettledOrThrow } from "../utils/all-settled-or-throw.js";

import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from "../services/email.service.js";
import { profilePhotoStorage } from "../services/profile-photo-storage.service.js";

// ======================================
// EMAIL CODE SETTINGS
// ======================================

const CODE_TTL_MS = 10 * 60 * 1000; // a code is valid for 10 minutes
const CODE_RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_CODE_ATTEMPTS = 5; // wrong guesses allowed per code
const recentCodeEmails = new Map();
const profilePhotoConfigurationMessage =
  "Profile photo uploads are unavailable. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.";

function isProfilePhotoConfigurationError(error) {
  return error?.code === "PROFILE_PHOTO_STORAGE_NOT_CONFIGURED";
}

function removeExpiredRecentCodeEmails(now) {
  const cutoff = now - CODE_RESEND_COOLDOWN_MS;
  for (const [userId, createdAt] of recentCodeEmails) {
    if (createdAt <= cutoff) recentCodeEmails.delete(userId);
  }
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

async function getLatestCodeCreatedAt(userId) {
  const [verification, reset] = await allSettledOrThrow([
    prisma.emailVerificationToken.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.passwordResetToken.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);
  const dates = [verification?.createdAt, reset?.createdAt].filter(Boolean);
  return dates.length ? new Date(Math.max(...dates.map(Number))) : null;
}

function reserveCodeEmail(userId) {
  const now = Date.now();
  removeExpiredRecentCodeEmails(now);
  const previous = recentCodeEmails.get(userId);
  if (previous && now - previous < CODE_RESEND_COOLDOWN_MS) return false;
  recentCodeEmails.set(userId, now);
  return true;
}

async function createOtpRecord(modelName, userId, code) {
  return prisma.$transaction(async (tx) => {
    const model = tx[modelName];
    await model.deleteMany({
      where: { userId, usedAt: null },
    });
    return model.create({
      data: {
        userId,
        codeHash: hashOtpCode(userId, code),
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      },
    });
  });
}

async function checkCodeAttempt(model, record, userId, code, purpose) {
  if (record.attempts >= MAX_CODE_ATTEMPTS) {
    return {
      status: 429,
      message: "Too many incorrect attempts. Please request a new code.",
    };
  }
  if (record.expiresAt <= new Date()) {
    return {
      status: 400,
      message: "This code has expired. Please request a new code.",
    };
  }
  if (verifyOtpCode(userId, code, record.codeHash)) return null;

  const increment = await model.updateMany({
    where: {
      id: record.id,
      usedAt: null,
      expiresAt: { gt: new Date() },
      attempts: { lt: MAX_CODE_ATTEMPTS },
    },
    data: { attempts: { increment: 1 } },
  });
  if (increment.count !== 1) {
    return {
      status: 429,
      message: "Too many incorrect attempts. Please request a new code.",
    };
  }

  if (record.attempts + 1 >= MAX_CODE_ATTEMPTS) {
    return {
      status: 429,
      message: "Too many incorrect attempts. Please request a new code.",
    };
  }
  return {
    status: 400,
    message: `Invalid or expired ${purpose} code.`,
  };
}

async function issueVerificationCode(user, { bypassCooldown = false } = {}) {
  if (!bypassCooldown) {
    const latest = await getLatestCodeCreatedAt(user.id);
    if (latest && Date.now() - latest.getTime() < CODE_RESEND_COOLDOWN_MS) {
      return {
        status: 429,
        message: "Please wait 30 seconds before requesting another code.",
      };
    }
    if (!reserveCodeEmail(user.id)) {
      return {
        status: 429,
        message: "Please wait 30 seconds before requesting another code.",
      };
    }
  }

  const code = generateOtpCode();
  await createOtpRecord("emailVerificationToken", user.id, code);
  try {
    await sendVerificationEmail({
      to: user.email,
      name: user.fullName,
      code,
    });
    return { status: 200 };
  } catch (error) {
    console.error("EDULAB verification email delivery failed:", error.message);
    return {
      status: 503,
      message: "Unable to send the verification code. Please try again later.",
    };
  }
}

// ======================================
// STUDENT REGISTRATION
// ======================================

export async function registerStudent(req, res, next) {
  let uploadedPhotoUrl = null;

  try {
    const {
      fullName,
      email,
      password,
      studentId,
      semester,
      phone,
    } = req.body;

    const normalizedEmail = normalizeEmail(email);

    const [existingUser, existingStudent] = await allSettledOrThrow([
      prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: {
          id: true,
          email: true,
          fullName: true,
          isVerified: true,
        },
      }),
      studentId
        ? prisma.user.findUnique({
            where: { studentId: studentId.trim() },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    if (existingUser) {
      if (!existingUser.isVerified) {
        const result = await issueVerificationCode(existingUser);
        if (result.status !== 200) {
          return res.status(result.status).json({
            success: false,
            ...(result.status === 503 ? { accountCreated: true } : {}),
            message: result.message,
          });
        }
        return res.status(200).json({
          success: true,
          message: "A new verification code has been sent to your email address.",
        });
      }

      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    if (existingStudent) {
      return res.status(409).json({
        success: false,
        message: "This Student ID is already registered.",
      });
    }

    const [passwordHashResult, photoResult] = await Promise.allSettled([
      bcrypt.hash(password, 12),
      req.file
        ? profilePhotoStorage.upload(req.file)
        : Promise.resolve(null),
    ]);

    if (photoResult.status === "fulfilled") {
      uploadedPhotoUrl = photoResult.value;
    }
    if (passwordHashResult.status === "rejected") {
      throw passwordHashResult.reason;
    }
    if (photoResult.status === "rejected") {
      throw photoResult.reason;
    }

    const passwordHash = passwordHashResult.value;

    const verificationCode = generateOtpCode();
    const expiresAt = new Date(Date.now() + CODE_TTL_MS);

    // Create user and verification code in one transaction.
    const user = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          fullName: fullName.trim(),
          email: normalizedEmail,
          passwordHash,
          profilePhoto: uploadedPhotoUrl,
          studentId: studentId?.trim() || null,
          semester: semester?.trim() || null,
          phone: phone?.trim() || null,
          role: "STUDENT",
          isVerified: false,
          isActive: true,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          profilePhoto: true,
          studentId: true,
          semester: true,
          role: true,
          isVerified: true,
          createdAt: true,
        },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: newUser.id,
          codeHash: hashOtpCode(newUser.id, verificationCode),
          expiresAt,
        },
      });

      return newUser;
    });

    // Send the 6-digit code through Brevo.
    try {
      await sendVerificationEmail({
        to: user.email,
        name: user.fullName,
        code: verificationCode,
      });
    } catch (emailError) {
      console.error(
        "EDULAB verification email delivery failed:",
        emailError.message
      );

      return res.status(503).json({
        success: false,
        accountCreated: true,
        message:
          "Your account was created, but we could not send the verification code. Please request a new code.",
      });
    }

    return res.status(201).json({
      success: true,
      message:
        "Registration successful. We have sent a 6-digit verification code to your email address.",
      user,
    });
  } catch (error) {
    await profilePhotoStorage.remove(uploadedPhotoUrl);

    if (isProfilePhotoConfigurationError(error)) {
      return res.status(503).json({
        success: false,
        message: profilePhotoConfigurationMessage,
      });
    }

    if (error.code === "P2002") {
      const existingUser = await prisma.user.findUnique({
        where: { email: normalizeEmail(req.body.email) },
        select: {
          id: true,
          email: true,
          fullName: true,
          isVerified: true,
        },
      });
      if (existingUser && !existingUser.isVerified) {
        const result = await issueVerificationCode(existingUser);
        if (result.status !== 200) {
          return res.status(result.status).json({
            success: false,
            ...(result.status === 503 ? { accountCreated: true } : {}),
            message: result.message,
          });
        }
        return res.status(200).json({
          success: true,
          message: "A new verification code has been sent to your email address.",
        });
      }

      return res.status(409).json({
        success: false,
        message: existingUser
          ? "An account with this email already exists."
          : "Email or Student ID is already registered.",
      });
    }

    next(error);
  }
}

// ======================================
// VERIFY STUDENT EMAIL (6-DIGIT CODE)
// ======================================

export async function verifyStudentEmail(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);
    const code = String(req.body.code).trim();

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code.",
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: "This email address is already verified.",
      });
    }

    const record = await prisma.emailVerificationToken.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (!record) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code.",
      });
    }

    const invalidAttempt = await checkCodeAttempt(
      prisma.emailVerificationToken,
      record,
      user.id,
      code,
      "verification"
    );
    if (invalidAttempt) {
      return res.status(invalidAttempt.status).json({
        success: false,
        message: invalidAttempt.message,
      });
    }

    await prisma.$transaction(async (tx) => {
      const tokenUpdate =
        await tx.emailVerificationToken.updateMany({
          where: {
            id: record.id,
            usedAt: null,
            expiresAt: {
              gt: new Date(),
            },
            attempts: { lt: MAX_CODE_ATTEMPTS },
          },
          data: {
            usedAt: new Date(),
          },
        });

      if (tokenUpdate.count !== 1) {
        throw new Error("VERIFICATION_TOKEN_ALREADY_USED");
      }

      await tx.user.update({
        where: {
          id: user.id,
        },
        data: {
          isVerified: true,
        },
      });
    });

    return res.status(200).json({
      success: true,
      message:
        "Email verified successfully. Your account is now active.",
    });
  } catch (error) {
    if (error.message === "VERIFICATION_TOKEN_ALREADY_USED") {
      return res.status(400).json({
        success: false,
        message:
          "This verification code is invalid or has already been used.",
      });
    }

    next(error);
  }
}

// ======================================
// RESEND VERIFICATION CODE
// ======================================

export async function resendVerificationEmail(req, res, next) {
  try {
    const email = normalizeEmail(req.body.email);

    const genericMessage =
      "If your account requires verification, a new code will be sent.";

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        isVerified: true,
      },
    });

    if (!user || user.isVerified) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    const result = await issueVerificationCode(user);
    if (result.status !== 200) {
      return res.status(result.status).json({
        success: false,
        message: result.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    next(error);
  }
}

// ======================================
// STUDENT LOGIN
// ======================================

export async function loginStudent(req, res, next) {
  try {
    const { email, password } = req.body;

    const normalizedEmail = normalizeEmail(email);

    const user = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before logging in.",
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been disabled.",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured.");
    }

    const token = jwt.sign(
      {
        userId: user.id,
        role: user.role,
        tokenVersion: user.tokenVersion ?? 0,
      },
      process.env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: "1d",
      }
    );

    res.cookie("edulab_token", token, {
      ...authCookieOptions(),
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        profilePhoto: user.profilePhoto,
        phone: user.phone,
        studentId: user.studentId,
        semester: user.semester,
        createdAt: user.createdAt,
        role: user.role,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================
// FORGOT PASSWORD (SENDS A 6-DIGIT CODE)
// ======================================

export async function forgotPassword(req, res, next) {
  try {
    const normalizedEmail = normalizeEmail(req.body.email);

    const genericMessage =
      "If an account exists with this email, a reset code will be sent.";

    const user = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (!user || !user.isActive || !user.isVerified) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    const latest = await getLatestCodeCreatedAt(user.id);
    if (
      latest &&
      Date.now() - latest.getTime() < CODE_RESEND_COOLDOWN_MS
    ) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }
    if (!reserveCodeEmail(user.id)) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }

    const resetCode = generateOtpCode();
    await createOtpRecord("passwordResetToken", user.id, resetCode);

    try {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.fullName,
        code: resetCode,
      });
    } catch (emailError) {
      console.error(
        "EDULAB password reset email delivery failed:",
        emailError.message
      );
    }

    return res.status(200).json({
      success: true,
      message: genericMessage,
    });
  } catch (error) {
    next(error);
  }
}

// ======================================
// RESET PASSWORD
// ======================================

export async function resetPassword(req, res, next) {
  try {
    const { newPassword } = req.body;
    const email = normalizeEmail(req.body.email);
    const code = String(req.body.code).trim();
    const genericMessage = "Invalid or expired reset code.";

    const user = await prisma.user.findUnique({
      where: { email },
    });
    if (!user || !user.isActive || !user.isVerified) {
      return res.status(400).json({
        success: false,
        message: genericMessage,
      });
    }

    const record = await prisma.passwordResetToken.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });
    if (!record) {
      return res.status(400).json({
        success: false,
        message: genericMessage,
      });
    }

    const invalidAttempt = await checkCodeAttempt(
      prisma.passwordResetToken,
      record,
      user.id,
      code,
      "reset"
    );
    if (invalidAttempt) {
      return res.status(invalidAttempt.status).json({
        success: false,
        message: invalidAttempt.message,
      });
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction(async (tx) => {
      const tokenUpdate = await tx.passwordResetToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: new Date() },
          attempts: { lt: MAX_CODE_ATTEMPTS },
        },
        data: { usedAt: new Date() },
      });

      if (tokenUpdate.count !== 1) {
        throw new Error("RESET_CODE_ALREADY_USED");
      }

      await tx.user.update({
        where: {
          id: user.id,
        },
        data: {
          passwordHash: newPasswordHash,
          tokenVersion: { increment: 1 },
        },
      });

      await tx.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          id: {
            not: record.id,
          },
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });
    });

    return res.status(200).json({
      success: true,
      message:
        "Password has been reset successfully. Please login with your new password.",
    });
  } catch (error) {
    if (error.message === "RESET_CODE_ALREADY_USED") {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset code.",
      });
    }

    next(error);
  }
}

// ======================================
// UPDATE STUDENT PROFILE
// ======================================

export async function updateProfile(req, res, next) {
  const data = {};

  if (typeof req.body.fullName === "string") {
    data.fullName = req.body.fullName.trim();
  }

  for (const field of ["studentId", "semester", "phone"]) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      data[field] = req.body[field]?.trim() || null;
    }
  }

  try {
    const updatedUser = await prisma.user.update({
      where: {
        id: req.user.id,
      },
      data,
      select: {
        id: true,
        fullName: true,
        email: true,
        profilePhoto: true,
        phone: true,
        studentId: true,
        semester: true,
        createdAt: true,
        role: true,
        isVerified: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "This Student ID is already registered.",
      });
    }

    next(error);
  }
}

// ======================================
// UPDATE PROFILE PHOTO
// ======================================

export async function updateProfilePhoto(req, res, next) {
  let uploadedPhotoUrl = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a profile photo.",
      });
    }

    uploadedPhotoUrl = await profilePhotoStorage.upload(req.file);

    const updatedUser = await prisma.user.update({
      where: {
        id: req.user.id,
      },
      data: {
        profilePhoto: uploadedPhotoUrl,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        profilePhoto: true,
        phone: true,
        studentId: true,
        semester: true,
        createdAt: true,
        role: true,
        isVerified: true,
      },
    });

    await profilePhotoStorage.remove(req.user.profilePhoto);

    return res.status(200).json({
      success: true,
      message: "Profile photo updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    await profilePhotoStorage.remove(uploadedPhotoUrl);

    if (isProfilePhotoConfigurationError(error)) {
      return res.status(503).json({
        success: false,
        message: profilePhotoConfigurationMessage,
      });
    }

    next(error);
  }
}

export async function logoutStudent(req, res, next) {
  try {
    if (req.user) {
      await prisma.user.updateMany({
        where: {
          id: req.user.id,
          tokenVersion: req.authTokenVersion,
        },
        data: {
          tokenVersion: { increment: 1 },
        },
      });
    }

    res.clearCookie("edulab_token", authCookieOptions());

    return res.status(200).json({
      success: true,
      message: "Logout successful.",
    });
  } catch (error) {
    next(error);
  }
}