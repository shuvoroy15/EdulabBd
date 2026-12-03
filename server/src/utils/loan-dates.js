// Shared date rules for book borrowing. All dates are handled as calendar
// days (yyyy-mm-dd) stored at 00:00 UTC, so they never shift between time zones.

export const MAX_LOAN_DAYS = 30; // longest allowed loan (borrow date -> return date)
export const MAX_PICKUP_DAYS_AHEAD = 14; // how far ahead a book may be reserved
const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfTodayUtc(now = new Date()) {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

// "2026-12-05" -> Date (00:00 UTC). Returns null for anything that is not a real date.
export function parseCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) return null;

  // Reject impossible dates such as 2026-02-31 (JS would roll them over).
  if (date.toISOString().slice(0, 10) !== value) return null;

  return date;
}

// Returns { borrowDate, returnDate } or { error } with a user-facing message.
export function validateLoanDates(borrowValue, returnValue, now = new Date()) {
  const borrowDate = parseCalendarDate(borrowValue);
  const returnDate = parseCalendarDate(returnValue);

  if (!borrowDate) {
    return { error: "Please choose a valid borrow date." };
  }

  if (!returnDate) {
    return { error: "Please choose a valid return date." };
  }

  const today = startOfTodayUtc(now);
  // One day of slack so visitors in any time zone are treated fairly.
  const earliestBorrow = new Date(today.getTime() - DAY_MS);
  const latestBorrow = new Date(
    today.getTime() + (MAX_PICKUP_DAYS_AHEAD + 1) * DAY_MS
  );

  if (borrowDate < earliestBorrow || borrowDate > latestBorrow) {
    return {
      error: `The borrow date must be between today and ${MAX_PICKUP_DAYS_AHEAD} days from today.`,
    };
  }

  if (returnDate <= borrowDate) {
    return { error: "The return date must be after the borrow date." };
  }

  if (returnDate.getTime() - borrowDate.getTime() > MAX_LOAN_DAYS * DAY_MS) {
    return {
      error: `A book can be borrowed for at most ${MAX_LOAN_DAYS} days.`,
    };
  }

  return { borrowDate, returnDate };
}

// A loan counts as overdue when it is still out and the due date has passed.
export function isOverdue(issuedBook, now = new Date()) {
  if (!issuedBook) return false;
  if (issuedBook.status === "RETURNED") return false;

  return new Date(issuedBook.dueDate) < startOfTodayUtc(now);
}
