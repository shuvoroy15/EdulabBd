
import { Router } from "express";

import {
  authenticateUser,
  authorizeRoles,
} from "../middleware/auth.middleware.js";

const router = Router();

// ======================================
// PROTECTED USER PROFILE
// ======================================

router.get(
  "/profile",
  authenticateUser,
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Authentication successful.",
      user: req.user,
    });
  }
);

// ======================================
// STUDENT ONLY ROUTE
// ======================================

router.get(
  "/student",
  authenticateUser,
  authorizeRoles("STUDENT"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Student access granted.",
      user: req.user,
    });
  }
);

// ======================================
// ADMIN ONLY ROUTE
// ======================================

router.get(
  "/admin",
  authenticateUser,
  authorizeRoles("ADMIN"),
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Admin access granted.",
      user: req.user,
    });
  }
);

export default router;
