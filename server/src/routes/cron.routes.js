import { Router } from "express";
import { timingSafeEqual } from "node:crypto";

import { cleanupExpiredOtpCodes } from "../services/otp-cleanup.service.js";

const router = Router();

router.get("/cleanup-otp", async (req, res, next) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return res.status(503).json({
      success: false,
      message: "Cron authentication is not configured.",
    });
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const provided = Buffer.from(req.get("authorization") || "");
  if (
    expected.length !== provided.length ||
    !timingSafeEqual(expected, provided)
  ) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized.",
    });
  }

  try {
    const deletedCount = await cleanupExpiredOtpCodes();
    return res.status(200).json({ success: true, deletedCount });
  } catch (error) {
    return next(error);
  }
});

export default router;
