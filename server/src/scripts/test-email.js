
import "dotenv/config";
import {
  verifyEmailConnection,
} from "../config/email.js";
import {
  sendMail,
} from "../config/email.js";

async function testEmail() {
  try {
    const recipient = process.env.TEST_EMAIL_TO;

    if (!recipient) {
      throw new Error("Please set TEST_EMAIL_TO in your .env file");
    }

    console.log("Checking Brevo SMTP connection...");

    await verifyEmailConnection();

    console.log("Brevo SMTP connection successful!");

    await sendMail({
      to: recipient,
      subject: "EDULAB Email Service Test",
      text: "Congratulations! Your EDULAB Brevo email service is working.",
      html: `
        <h2>EDULAB Email Service Test</h2>
        <p>Congratulations!</p>
        <p>Your Brevo SMTP email service is working successfully.</p>
      `,
    });

    console.log("Test email sent successfully!");
  } catch (error) {
    console.error("Email test failed:", error.message);
    process.exitCode = 1;
  }
}

testEmail();
