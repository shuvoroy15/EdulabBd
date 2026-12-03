
import "dotenv/config";
import app from "./app.js";
import prisma from "./config/database.js";
import {
  validateJwtSecret,
  validateOtpSecret,
} from "./config/security.js";
import { cleanupExpiredOtpCodes } from "./services/otp-cleanup.service.js";
import { ensureAdminFromEnvironment } from "./services/admin-account.service.js";

const port = Number(process.env.PORT || 5000);

let server;
let cleanupTimer;

async function startServer() {
  try {
    validateJwtSecret(process.env.JWT_SECRET, process.env.NODE_ENV);
    validateOtpSecret(process.env.OTP_SECRET, process.env.NODE_ENV);

    // Connect to MySQL database
    await prisma.$connect();

    console.log("Edulab database connected successfully");
    await cleanupExpiredOtpCodes();
    await ensureAdminFromEnvironment();
    cleanupTimer = setInterval(() => {
      cleanupExpiredOtpCodes().catch((error) => {
        console.error("Expired OTP cleanup failed:", error.message);
      });
    }, 60 * 60 * 1000);
    cleanupTimer.unref();

    // Start Express server
    server = app.listen(port, () => {
      console.log(`Edulab API listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start Edulab server:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down Edulab server...`);
  clearInterval(cleanupTimer);

  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      console.log("Database disconnected successfully");
      process.exit(0);
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
