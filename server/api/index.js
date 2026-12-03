import "dotenv/config";

import app from "../src/app.js";
import {
  validateJwtSecret,
  validateOtpSecret,
} from "../src/config/security.js";

validateJwtSecret(process.env.JWT_SECRET, process.env.NODE_ENV);
validateOtpSecret(process.env.OTP_SECRET, process.env.NODE_ENV);

export default app;
