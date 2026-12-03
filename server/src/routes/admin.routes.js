import { Router } from "express";
import { body, param, validationResult } from "express-validator";

import {
  approveRequest,
  getAdminStats,
  listAdminRequests,
  listUsers,
  markReturned,
  rejectRequest,
} from "../controllers/admin.controller.js";
import {
  authenticateUser,
  authorizeRoles,
} from "../middleware/auth.middleware.js";

const router = Router();

function validateRequest(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
    });
  }

  next();
}

const idParam = param("id").isInt({ min: 1 }).withMessage("Invalid request id.");

// Every admin route requires a logged-in ADMIN account.
router.use(authenticateUser, authorizeRoles("ADMIN"));

router.get("/stats", getAdminStats);
router.get("/users", listUsers);
router.get("/requests", listAdminRequests);

router.patch("/requests/:id/approve", idParam, validateRequest, approveRequest);

router.patch(
  "/requests/:id/reject",
  idParam,
  body("reason")
    .optional({ values: "falsy" })
    .isString()
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("The reason cannot exceed 500 characters."),
  validateRequest,
  rejectRequest
);

router.patch("/requests/:id/return", idParam, validateRequest, markReturned);

export default router;
