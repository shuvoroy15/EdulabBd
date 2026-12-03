import { Router } from "express";
import { body, param, validationResult } from "express-validator";

import {
  cancelMyBorrowRequest,
  createBorrowRequest,
  listMyBorrowRequests,
} from "../controllers/borrow.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";

const router = Router();

const createValidation = [
  body("isbn")
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Book ISBN is required.")
    .isLength({ max: 40 })
    .withMessage("Invalid book ISBN."),

  body("borrowDate")
    .isString()
    .withMessage("Please choose a valid borrow date.")
    .bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage("Please choose a valid borrow date."),

  body("expectedReturnDate")
    .isString()
    .withMessage("Please choose a valid return date.")
    .bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage("Please choose a valid return date."),

  body("notes")
    .optional({ values: "falsy" })
    .isString()
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Notes cannot exceed 500 characters."),
];

function validateRequest(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg,
      })),
    });
  }

  next();
}

router.post("/", authenticateUser, createValidation, validateRequest, createBorrowRequest);
router.get("/mine", authenticateUser, listMyBorrowRequests);
router.patch(
  "/:id/cancel",
  authenticateUser,
  param("id").isInt({ min: 1 }).withMessage("Invalid request id."),
  validateRequest,
  cancelMyBorrowRequest
);

export default router;
