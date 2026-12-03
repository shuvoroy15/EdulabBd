import { Router } from "express";

import {
  body,
  validationResult,
} from "express-validator";

import {
  registerStudent,
  verifyStudentEmail,
  resendVerificationEmail,
  loginStudent,
  forgotPassword,
  resetPassword,
  updateProfile,
  updateProfilePhoto,
  logoutStudent,
} from "../controllers/auth.controller.js";

import {
  authenticateUser,
  authenticateUserIfPresent,
} from "../middleware/auth.middleware.js";
import { otpRateLimit } from "../middleware/otp-rate-limit.middleware.js";

import {
  uploadProfilePhoto,
} from "../middleware/upload.middleware.js";

const router = Router();

// ======================================
// REGISTRATION VALIDATION
// ======================================

const registrationValidation = [
  body("fullName")
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Full name is required.")
    .isLength({ max: 150 })
    .withMessage("Full name cannot exceed 150 characters."),

  body("email")
    .isString()
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address."),

  body("password")
    .isString()
    .bail()
    .isLength({ min: 8, max: 72 })
    .bail()
    .custom((value) => Buffer.byteLength(value, "utf8") <= 72)
    .withMessage("Password must be 8-72 characters and at most 72 bytes."),

  body("studentId")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 80 })
    .withMessage("Student ID cannot exceed 80 characters."),

  body("semester")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 40 })
    .withMessage("Semester cannot exceed 40 characters."),

  body("phone")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 30 })
    .withMessage("Phone cannot exceed 30 characters."),
];

// ======================================
// EMAIL VERIFICATION VALIDATION (6-digit code)
// ======================================

const verificationValidation = [
  body("email")
    .isString()
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address."),

  body("code")
    .isString()
    .bail()
    .trim()
    .matches(/^\d{6}$/)
    .withMessage("Please enter the 6-digit code."),
];

// ======================================
// RESEND VERIFICATION VALIDATION
// ======================================

const resendVerificationValidation = [
  body("email")
    .isString()
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address."),
];

// ======================================
// LOGIN VALIDATION
// ======================================

const loginValidation = [
  body("email")
    .isString()
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address."),

  body("password")
    .isString()
    .bail()
    .notEmpty()
    .withMessage("Password is required.")
    .bail()
    .custom((value) => Buffer.byteLength(value, "utf8") <= 72)
    .withMessage("Password cannot exceed 72 bytes."),
];

// ======================================
// FORGOT PASSWORD VALIDATION
// ======================================

const forgotPasswordValidation = [
  body("email")
    .isString()
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address."),
];

// ======================================
// RESET PASSWORD VALIDATION
// ======================================

const resetPasswordValidation = [
  body("email")
    .isString()
    .bail()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address."),

  body("code")
    .isString()
    .bail()
    .trim()
    .matches(/^\d{6}$/)
    .withMessage("Please enter the 6-digit code."),

  body("newPassword")
    .isString()
    .bail()
    .isLength({ min: 8, max: 72 })
    .bail()
    .custom((value) => Buffer.byteLength(value, "utf8") <= 72)
    .withMessage("Password must be 8-72 characters and at most 72 bytes."),
];

// ======================================
// PROFILE UPDATE VALIDATION
// ======================================

const profileValidation = [
  body("fullName")
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Full name is required.")
    .isLength({ max: 150 })
    .withMessage("Full name cannot exceed 150 characters."),

  body("studentId")
    .optional({ values: "falsy" })
    .isString()
    .bail()
    .trim()
    .isLength({ max: 80 })
    .withMessage("Student ID cannot exceed 80 characters."),

  body("semester")
    .optional({ values: "falsy" })
    .isString()
    .bail()
    .trim()
    .isLength({ max: 40 })
    .withMessage("Semester cannot exceed 40 characters."),

  body("phone")
    .optional({ values: "falsy" })
    .isString()
    .bail()
    .trim()
    .isLength({ max: 30 })
    .withMessage("Phone cannot exceed 30 characters."),
];

// ======================================
// VALIDATION MIDDLEWARE
// ======================================

function validateRequest(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg,
      })),
    });
  }

  next();
}

// ======================================
// AUTH ROUTES
// ======================================

// Student Registration
router.post(
  "/register",
  uploadProfilePhoto,
  otpRateLimit({
    route: "register",
    maxPerIp: 30,
    maxPerEmail: 5,
  }),
  registrationValidation,
  validateRequest,
  registerStudent
);

// Email Verification (email + 6-digit code)
router.post(
  "/verify-email",
  otpRateLimit({
    route: "verify-email",
    maxPerIp: 60,
    maxPerEmail: 20,
  }),
  verificationValidation,
  validateRequest,
  verifyStudentEmail
);

// Resend Verification Code
router.post(
  "/resend-verification",
  otpRateLimit({
    route: "resend-verification",
    maxPerIp: 10,
    maxPerEmail: 5,
  }),
  resendVerificationValidation,
  validateRequest,
  resendVerificationEmail
);

// Student Login
router.post(
  "/login",
  otpRateLimit({
    route: "login",
    maxPerIp: 60,
    maxPerEmail: 10,
  }),
  loginValidation,
  validateRequest,
  loginStudent
);

// Current User / Session Check
router.get(
  "/me",
  authenticateUser,
  (req, res) => {
    return res.status(200).json({
      success: true,
      authenticated: true,
      message: "User session is valid.",
      user: req.user,
    });
  }
);

// Update profile fields
router.patch(
  "/profile",
  authenticateUser,
  profileValidation,
  validateRequest,
  updateProfile
);

// Update Profile Photo
router.patch(
  "/profile/photo",
  authenticateUser,
  uploadProfilePhoto,
  updateProfilePhoto
);

// Student Logout
router.post(
  "/logout",
  authenticateUserIfPresent,
  logoutStudent
);

// Forgot Password (sends a 6-digit code)
router.post(
  "/forgot-password",
  otpRateLimit({
    route: "forgot-password",
    maxPerIp: 20,
    maxPerEmail: 5,
    genericSuccess: true,
  }),
  forgotPasswordValidation,
  validateRequest,
  forgotPassword
);

// Reset password with the emailed 6-digit code.
router.post(
  "/reset-password",
  otpRateLimit({
    route: "reset-password",
    maxPerIp: 60,
    maxPerEmail: 20,
  }),
  resetPasswordValidation,
  validateRequest,
  resetPassword
);

export default router;