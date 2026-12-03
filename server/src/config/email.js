import nodemailer from "nodemailer";

let transporter;

function smtpConfigured() {
  return Boolean(process.env.BREVO_SMTP_USER && process.env.BREVO_SMTP_PASS);
}

function apiConfigured() {
  return Boolean(process.env.BREVO_API_KEY);
}

function getTransporter() {
  const user = process.env.BREVO_SMTP_USER;
  const pass = process.env.BREVO_SMTP_PASS;

  if (!user || !pass) {
    throw new Error("Brevo SMTP credentials are missing.");
  }

  if (!transporter) {
    const port = Number(process.env.BREVO_SMTP_PORT || 587);

    transporter = nodemailer.createTransport({
      host: process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com",
      port,
      secure: port === 465,
      pool: true,
      maxConnections: 3,
      maxMessages: 200,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
      dnsTimeout: 5_000,
      auth: { user, pass },
    });
  }

  return transporter;
}

export function isEmailConfigured() {
  return apiConfigured() || smtpConfigured();
}

export async function warmUpEmailConnection() {
  if (apiConfigured() || !smtpConfigured()) return false;
  await getTransporter().verify();
  return true;
}

export async function verifyEmailConnection() {
  if (apiConfigured()) {
    const response = await fetch("https://api.brevo.com/v3/account", {
      headers: { "api-key": process.env.BREVO_API_KEY },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      throw new Error(`Brevo API check failed (HTTP ${response.status}).`);
    }
    return true;
  }

  await getTransporter().verify();
  return true;
}

async function sendWithApi({ to, subject, text, html, fromEmail, fromName }) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Brevo API rejected the email (HTTP ${response.status}) ${detail.slice(0, 200)}`
    );
  }

  return response.json().catch(() => ({}));
}

export async function sendMail({ to, subject, text, html }) {
  if (!to || !subject || (!text && !html)) {
    throw new Error("Recipient, subject and email content are required");
  }

  const fromEmail = process.env.EMAIL_FROM_ADDRESS;

  if (!fromEmail) {
    throw new Error("EMAIL_FROM_ADDRESS is not configured.");
  }

  const fromName = process.env.EMAIL_FROM_NAME || "EDULAB Library";

  if (apiConfigured()) {
    return sendWithApi({ to, subject, text, html, fromEmail, fromName });
  }

  const result = await getTransporter().sendMail({
    from: { name: fromName, address: fromEmail },
    to,
    subject,
    text,
    html,
  });

  if (!result.accepted?.length || result.rejected?.length) {
    throw new Error("SMTP server did not accept the email recipient.");
  }

  return result;
}

export function canSendInBackground() {
  return !process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME;
}

export async function sendMailWithRetry(message, { retries = 1 } = {}) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await sendMail(message);
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  }

  throw lastError;
}