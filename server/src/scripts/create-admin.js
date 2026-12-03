import "dotenv/config";
import prisma from "../config/database.js";
import { ensureAdminAccount } from "../services/admin-account.service.js";

// Usage:
//   npm run create-admin -- admin@university.edu "StrongPassword123" "Library Admin"
// or set ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME in server/.env and run:
//   npm run create-admin
//
// Creates the admin account, or promotes an existing user to admin and sets
// the given password.

const [argEmail, argPassword, argName] = process.argv.slice(2);

try {
  const result = await ensureAdminAccount({
    email: argEmail || process.env.ADMIN_EMAIL,
    password: argPassword || process.env.ADMIN_PASSWORD,
    fullName: argName || process.env.ADMIN_NAME,
    resetPassword: true,
  });

  console.log(`Admin account ${result.action}: ${result.email}`);
  process.exitCode = 0;
} catch (error) {
  console.error(`Could not create the admin account: ${error.message}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
