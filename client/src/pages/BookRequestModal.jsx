import React, { useEffect, useRef, useState } from "react";
import { BookOpen, CheckCircle2, X } from "lucide-react";
import api from "../services/api";

const MAX_LOAN_DAYS = 30;
const DEFAULT_LOAN_DAYS = 14;
const MAX_PICKUP_DAYS_AHEAD = 14;

// yyyy-mm-dd in the visitor's local time zone, `days` from today
function dateInDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// yyyy-mm-dd + n days -> yyyy-mm-dd (calendar arithmetic, no time zone drift)
function addDaysToIso(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function BookRequestModal({ book, user, onClose }) {
  const today = dateInDays(0);
  const [borrowDate, setBorrowDate] = useState(today);
  const [returnDate, setReturnDate] = useState(
    addDaysToIso(today, DEFAULT_LOAN_DAYS)
  );
  const [notes, setNotes] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const dialogRef = useRef(null);

  const coverUrl =
    book.image ||
    (book.isbn ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-L.jpg` : "");
  const category = book.category || book.subject;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Pause page smooth-scrolling so this form scrolls on its own.
    window.__lenis?.stop();

    const onKeyDown = (event) => {
      if (event.key === "Escape" && !loading) onClose();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.__lenis?.start();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [loading, onClose]);

  // Keep the return date valid whenever the borrow date changes.
  const changeBorrowDate = (value) => {
    setBorrowDate(value);

    if (!value) return;

    const earliestReturn = addDaysToIso(value, 1);
    const latestReturn = addDaysToIso(value, MAX_LOAN_DAYS);

    if (!returnDate || returnDate < earliestReturn || returnDate > latestReturn) {
      setReturnDate(addDaysToIso(value, DEFAULT_LOAN_DAYS));
    }
  };

  const submitRequest = async (event) => {
    event.preventDefault();
    setError("");

    if (!borrowDate || !returnDate) {
      setError("Please choose both the borrow date and the return date.");
      return;
    }

    if (returnDate <= borrowDate) {
      setError("The return date must be after the borrow date.");
      return;
    }

    try {
      setLoading(true);
      const response = await api.post("/borrow-requests", {
        isbn: book.isbn,
        borrowDate,
        expectedReturnDate: returnDate,
        notes,
      });
      setSubmitted(response.request);
    } catch (requestError) {
      setError(requestError.message || "Unable to submit your request.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-[#142B45] outline-none transition focus:border-[#D6A84F] focus:bg-white focus:ring-4 focus:ring-[#D6A84F]/15";
  const readOnlyClass =
    "w-full rounded-xl border border-slate-100 bg-slate-100 px-4 py-3 text-sm text-slate-600";

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-[#0A1828]/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <section
        ref={dialogRef}
        data-lenis-prevent
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-request-title"
        className="max-h-[94dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:max-w-xl sm:rounded-3xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="book-request-title"
              className="font-display text-2xl font-bold text-[#142B45]"
            >
              {submitted ? "Request submitted" : "Request this book"}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {submitted
                ? "The library staff will review your request."
                : "Check the details and choose when you will borrow and return the book."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close request form"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Book summary */}
        <div className="mt-6 flex items-center gap-4 rounded-2xl border border-slate-100 bg-[#F7F8FA] p-4">
          {coverUrl && !coverFailed ? (
            <img
              src={coverUrl}
              alt={`${book.title} book cover`}
              onError={() => setCoverFailed(true)}
              className="h-24 w-16 shrink-0 rounded-[3px] object-cover shadow-md"
            />
          ) : (
            <div className="grid h-24 w-16 shrink-0 place-items-center rounded-[3px] bg-[#142B45]">
              <BookOpen size={24} className="text-[#D6A84F]" />
            </div>
          )}
          <div className="min-w-0">
            {category && (
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#B58A35]">
                {category}
              </p>
            )}
            <h3 className="mt-1 font-display text-lg font-semibold leading-6 text-[#142B45]">
              {book.title}
            </h3>
            <p className="mt-1 text-sm text-slate-500">By {book.author}</p>
          </div>
        </div>

        {submitted ? (
          <div className="mt-6" role="status">
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-emerald-800">
              <CheckCircle2 size={22} className="mt-0.5 shrink-0" />
              <div className="text-sm leading-6">
                <p className="font-semibold">
                  Request #{submitted.id} is {String(submitted.status).toLowerCase()}.
                </p>
                <p>
                  Borrow date: {formatDate(submitted.borrowDate)}. Return date:{" "}
                  {formatDate(submitted.expectedReturnDate)}. You will get an
                  email as soon as the library has reviewed your request, and
                  you can follow it in your dashboard.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#142B45] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1d3b5d]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitRequest} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">
                Name
                <input className={`${readOnlyClass} mt-2`} value={user.fullName || ""} readOnly />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Email
                <input className={`${readOnlyClass} mt-2`} value={user.email || ""} readOnly />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Student ID
                <input
                  className={`${readOnlyClass} mt-2`}
                  value={user.studentId || "Not added yet"}
                  readOnly
                />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                Phone
                <input
                  className={`${readOnlyClass} mt-2`}
                  value={user.phone || "Not added yet"}
                  readOnly
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">
                Borrow date
                <input
                  type="date"
                  required
                  value={borrowDate}
                  min={dateInDays(0)}
                  max={dateInDays(MAX_PICKUP_DAYS_AHEAD)}
                  onChange={(event) => changeBorrowDate(event.target.value)}
                  className={`${inputClass} mt-2`}
                />
                <span className="mt-1 block text-xs font-normal text-slate-400">
                  The day you will collect the book.
                </span>
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                Return date
                <input
                  type="date"
                  required
                  value={returnDate}
                  min={borrowDate ? addDaysToIso(borrowDate, 1) : dateInDays(1)}
                  max={
                    borrowDate
                      ? addDaysToIso(borrowDate, MAX_LOAN_DAYS)
                      : dateInDays(MAX_LOAN_DAYS)
                  }
                  onChange={(event) => setReturnDate(event.target.value)}
                  className={`${inputClass} mt-2`}
                />
                <span className="mt-1 block text-xs font-normal text-slate-400">
                  Up to {MAX_LOAN_DAYS} days after the borrow date.
                </span>
              </label>
            </div>

            <label className="block text-sm font-semibold text-slate-700">
              Notes for the librarian (optional)
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength={500}
                rows={3}
                className={`${inputClass} mt-2 resize-none`}
                placeholder="Course name, pick-up time, anything the library should know"
              />
            </label>

            <label className="flex items-start gap-3 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(event) => setAgreed(event.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#142B45]"
              />
              I will take care of the book and return it on or before the return date.
            </label>

            {error && (
              <p
                className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700"
                role="alert"
              >
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !agreed}
                className="rounded-xl bg-[#142B45] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d3b5d] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Submitting..." : "Submit request"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
