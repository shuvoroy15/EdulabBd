import assert from "node:assert/strict";
import test from "node:test";
import {
  isOverdue,
  parseCalendarDate,
  validateLoanDates,
} from "../src/utils/loan-dates.js";

const NOW = new Date("2026-12-02T10:00:00.000Z");

test("parseCalendarDate accepts real dates only", () => {
  assert.equal(
    parseCalendarDate("2026-12-05").toISOString(),
    "2026-12-05T00:00:00.000Z"
  );
  assert.equal(parseCalendarDate("2026-02-31"), null);
  assert.equal(parseCalendarDate("05/12/2026"), null);
  assert.equal(parseCalendarDate(undefined), null);
  assert.equal(parseCalendarDate(20261205), null);
});

test("a valid borrow and return date pair is accepted", () => {
  const result = validateLoanDates("2026-12-03", "2026-12-17", NOW);
  assert.equal(result.error, undefined);
  assert.equal(result.borrowDate.toISOString(), "2026-12-03T00:00:00.000Z");
  assert.equal(result.returnDate.toISOString(), "2026-12-17T00:00:00.000Z");
});

test("borrowing today is allowed", () => {
  assert.equal(validateLoanDates("2026-12-02", "2026-12-09", NOW).error, undefined);
});

test("dates in the past or too far ahead are rejected", () => {
  assert.ok(validateLoanDates("2026-11-20", "2026-11-30", NOW).error);
  assert.ok(validateLoanDates("2027-02-01", "2027-02-10", NOW).error);
});

test("return date must be after the borrow date and within 30 days", () => {
  assert.match(
    validateLoanDates("2026-12-05", "2026-12-05", NOW).error,
    /after the borrow date/
  );
  assert.match(
    validateLoanDates("2026-12-05", "2026-12-01", NOW).error,
    /after the borrow date/
  );
  assert.match(
    validateLoanDates("2026-12-05", "2027-01-20", NOW).error,
    /at most 30 days/
  );
  assert.equal(validateLoanDates("2026-12-05", "2027-01-04", NOW).error, undefined);
});

test("missing or malformed dates give a clear message", () => {
  assert.match(validateLoanDates(undefined, "2026-12-10", NOW).error, /borrow date/);
  assert.match(validateLoanDates("2026-12-05", "nope", NOW).error, /return date/);
});

test("isOverdue only flags loans that are still out past their due date", () => {
  assert.equal(isOverdue(null, NOW), false);
  assert.equal(isOverdue({ status: "RETURNED", dueDate: "2026-11-01" }, NOW), false);
  assert.equal(isOverdue({ status: "ISSUED", dueDate: "2026-11-30T00:00:00.000Z" }, NOW), true);
  assert.equal(isOverdue({ status: "ISSUED", dueDate: "2026-12-02T00:00:00.000Z" }, NOW), false);
  assert.equal(isOverdue({ status: "ISSUED", dueDate: "2026-12-20T00:00:00.000Z" }, NOW), false);
});
