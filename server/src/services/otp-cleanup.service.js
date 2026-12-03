import prisma from "../config/database.js";
import { allSettledOrThrow } from "../utils/all-settled-or-throw.js";

export async function cleanupExpiredOtpCodes(now = new Date()) {
  const where = {
    OR: [
      { expiresAt: { lte: now } },
      { usedAt: { not: null } },
    ],
  };

  const [verification, reset] = await allSettledOrThrow([
    prisma.emailVerificationToken.deleteMany({ where }),
    prisma.passwordResetToken.deleteMany({ where }),
  ]);

  return verification.count + reset.count;
}
