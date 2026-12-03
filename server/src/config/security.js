export function validateJwtSecret(jwtSecret, nodeEnv) {
  if (
    nodeEnv === "production" &&
    (!jwtSecret || Buffer.byteLength(jwtSecret, "utf8") < 32)
  ) {
    throw new Error(
      "JWT_SECRET must contain at least 32 bytes in production."
    );
  }
}

export function validateOtpSecret(otpSecret, nodeEnv) {
  if (!otpSecret) {
    throw new Error("OTP_SECRET must be configured.");
  }
  if (nodeEnv === "production" && Buffer.byteLength(otpSecret, "utf8") < 32) {
    throw new Error(
      "OTP_SECRET must contain at least 32 bytes in production."
    );
  }
}
