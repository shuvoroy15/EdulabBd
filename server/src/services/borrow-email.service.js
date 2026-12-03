import { sendMail } from "../config/email.js";

// Emails about borrowing requests. They share the look of the verification
// emails (navy header, gold accent) so the whole system feels consistent.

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

export function formatEmailDate(value) {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function assertMailReady(to) {
  if (!process.env.BREVO_SMTP_USER || !process.env.BREVO_SMTP_PASS) {
    throw new Error("Brevo SMTP credentials are missing.");
  }

  if (!process.env.EMAIL_FROM_ADDRESS) {
    throw new Error("EMAIL_FROM_ADDRESS is not configured.");
  }

  if (!to) {
    throw new Error("Recipient email is required.");
  }
}

function detailRow(label, value) {
  return `
        <tr>
          <td style="padding:10px 0;color:#64748b;font-size:13px;border-bottom:1px solid #eef1f5;width:42%;">${escapeHtml(label)}</td>
          <td style="padding:10px 0;color:#142B45;font-size:14px;font-weight:bold;border-bottom:1px solid #eef1f5;">${escapeHtml(value)}</td>
        </tr>`;
}

function buildBorrowEmail({ title, badge, badgeColor, name, intro, rows, closing }) {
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

      <span style="display:inline-block;padding:6px 14px;border-radius:999px;background-color:${badgeColor};color:#ffffff;font-size:12px;font-weight:bold;letter-spacing:1px;">${escapeHtml(badge)}</span>

      <h2 style="color:#142B45;font-size:23px;margin:18px 0;">${escapeHtml(title)}</h2>

      <p style="color:#475569;font-size:15px;line-height:1.7;">Hello ${escapeHtml(name || "Student")},</p>

      <p style="color:#475569;font-size:15px;line-height:1.7;">${escapeHtml(intro)}</p>

      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:22px 0;border-top:2px solid #D6A84F;">
${rows.join("")}
      </table>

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
// REQUEST APPROVED -> CONFIRMATION EMAIL
// ======================================

export async function sendBorrowApprovedEmail({
  to,
  name,
  requestId,
  bookTitle,
  bookAuthor,
  borrowDate,
  dueDate,
}) {
  assertMailReady(to);

  const text = `Hello ${name || "Student"},

Good news! Your request #${requestId} has been approved.

Book: ${bookTitle}${bookAuthor ? ` by ${bookAuthor}` : ""}
Borrow date: ${formatEmailDate(borrowDate)}
Return by: ${formatEmailDate(dueDate)}

You can now collect the book from the EDULAB library desk on or after your borrow date. Please bring your student ID card and return the book on or before the return date.

EDULAB Library Team`;

  return sendMail({
    to,
    subject: `Your book request is approved: ${bookTitle}`,
    text,
    html: buildBorrowEmail({
      title: "Your Book Request Is Approved",
      badge: "APPROVED",
      badgeColor: "#16a34a",
      name,
      intro:
        "Good news! The library has approved your request. You can collect your book from the EDULAB library desk on or after your borrow date.",
      rows: [
        detailRow("Request number", `#${requestId}`),
        detailRow("Book", bookTitle),
        detailRow("Author", bookAuthor || "-"),
        detailRow("Borrow date", formatEmailDate(borrowDate)),
        detailRow("Return by", formatEmailDate(dueDate)),
      ],
      closing:
        "Please bring your student ID card when you collect the book, and return it on or before the return date so other students can borrow it too.",
    }),
  });
}

// ======================================
// REQUEST REJECTED -> INFORMATION EMAIL
// ======================================

export async function sendBorrowRejectedEmail({
  to,
  name,
  requestId,
  bookTitle,
  reason,
}) {
  assertMailReady(to);

  const text = `Hello ${name || "Student"},

We're sorry, but your request #${requestId} for "${bookTitle}" could not be approved.${reason ? `\n\nReason: ${reason}` : ""}

You are welcome to request another book or try again later.

EDULAB Library Team`;

  return sendMail({
    to,
    subject: `Update on your book request: ${bookTitle}`,
    text,
    html: buildBorrowEmail({
      title: "Your Book Request Was Not Approved",
      badge: "NOT APPROVED",
      badgeColor: "#dc2626",
      name,
      intro:
        "We're sorry, but the library could not approve your request this time.",
      rows: [
        detailRow("Request number", `#${requestId}`),
        detailRow("Book", bookTitle),
        detailRow("Reason", reason || "No reason was given."),
      ],
      closing:
        "You are welcome to request another book or try again later.",
    }),
  });
}
