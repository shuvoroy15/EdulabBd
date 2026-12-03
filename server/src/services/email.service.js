import {
  sendMail,
  verifyEmailConnection,
} from "../config/email.js";

const CODE_VALID_MINUTES = 10;

// ======================================
// HTML ESCAPE HELPER
// ======================================

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

function assertEmailConfig(to, code) {
  if (
    !process.env.BREVO_SMTP_USER ||
    !process.env.BREVO_SMTP_PASS
  ) {
    throw new Error("Brevo SMTP credentials are missing.");
  }

  if (!process.env.EMAIL_FROM_ADDRESS) {
    throw new Error("EMAIL_FROM_ADDRESS is not configured.");
  }

  if (!to || !code) {
    throw new Error("Recipient email and code are required.");
  }
}

// ======================================
// SHARED CODE EMAIL TEMPLATE
// ======================================

function buildCodeEmail({ title, intro, name, code, closing }) {
  const safeName = escapeHtml(name || "Student");
  const spacedCode = String(code).split("").join(" ");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>

<body style="margin:0;padding:30px 15px;background-color:#F7F8FA;font-family:Arial,Helvetica,sans-serif;">

  <div style="max-width:560px;margin:0 auto;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e8edf2;">

    <div style="background-color:#142B45;padding:32px 25px;text-align:center;">
      <h1 style="margin:0;color:#ffffff;font-size:28px;letter-spacing:2px;">EDULAB</h1>
      <p style="margin:8px 0 0;color:#D6A84F;font-size:12px;letter-spacing:2px;">UNIVERSITY LIBRARY SYSTEM</p>
    </div>

    <div style="padding:35px 30px;">

      <h2 style="color:#142B45;font-size:23px;margin:0 0 18px;">${escapeHtml(title)}</h2>

      <p style="color:#475569;font-size:15px;line-height:1.7;">Hello ${safeName},</p>

      <p style="color:#475569;font-size:15px;line-height:1.7;">${escapeHtml(intro)}</p>

      <div style="margin:28px 0;padding:20px 10px;text-align:center;background-color:#F7F8FA;border:2px dashed #D6A84F;border-radius:12px;">
        <span style="font-size:38px;font-weight:bold;letter-spacing:6px;color:#142B45;font-family:'Courier New',Courier,monospace;">${spacedCode}</span>
      </div>

      <p style="color:#64748b;font-size:13px;line-height:1.7;">
        This code expires in <strong>${CODE_VALID_MINUTES} minutes</strong> and can only be used once.
        Never share it with anyone. EDULAB staff will never ask for it.
      </p>

      <p style="color:#64748b;font-size:13px;line-height:1.7;">${escapeHtml(closing)}</p>

    </div>

    <div style="background-color:#F7F8FA;padding:22px;text-align:center;">
      <p style="color:#64748b;font-size:12px;margin:0;">
        © ${new Date().getFullYear()} EDULAB Library. All rights reserved.
      </p>
    </div>

  </div>

</body>
</html>
  `;
}

// ======================================
// SEND VERIFICATION CODE
// ======================================

export const sendVerificationEmail = async ({
  to,
  name,
  code,
}) => {
  assertEmailConfig(to, code);

  return sendMail({
    to,
    subject: "Your EDULAB verification code",
    text: `
Hello ${name || "Student"},

Thank you for registering with EDULAB Library.

Your verification code is: ${code}

This code expires in ${CODE_VALID_MINUTES} minutes and can only be used once.
Never share it with anyone.

If you didn't request this account, please ignore this email.

EDULAB Library Team
    `,
    html: buildCodeEmail({
      title: "Verify Your Email Address",
      intro:
        "Thank you for joining EDULAB Library. Enter this code on the sign-up screen to activate your student account.",
      name,
      code,
      closing:
        "If you didn't request this account, you can safely ignore this email.",
    }),
  });
};

// ======================================
// SEND PASSWORD RESET CODE
// ======================================

export const sendPasswordResetEmail = async ({
  to,
  name,
  code,
}) => {
  assertEmailConfig(to, code);

  return sendMail({
    to,
    subject: "Your EDULAB password reset code",
    text: `Hello ${name || "Student"},

We received a request to reset your EDULAB password.

Your password reset code is: ${code}

This code expires in ${CODE_VALID_MINUTES} minutes and can only be used once.
Never share it with anyone. If you did not request a reset, ignore this email.`,
    html: buildCodeEmail({
      title: "Reset Your Password",
      intro:
        "We received a request to reset your EDULAB account password. Enter this code on the reset screen to choose a new password.",
      name,
      code,
      closing:
        "If you did not request a password reset, you can ignore this email. Your password will not change.",
    }),
  });
};

export const verifyEmailTransport = verifyEmailConnection;