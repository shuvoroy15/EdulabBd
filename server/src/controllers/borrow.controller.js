import prisma from "../config/database.js";
import { findCatalogBook } from "../config/catalog.js";
import {
  MAX_LOAN_DAYS,
  MAX_PICKUP_DAYS_AHEAD,
  isOverdue,
  validateLoanDates,
} from "../utils/loan-dates.js";

export { MAX_LOAN_DAYS, MAX_PICKUP_DAYS_AHEAD };

export const requestSelect = {
  id: true,
  status: true,
  requestDate: true,
  borrowDate: true,
  expectedReturnDate: true,
  notes: true,
  rejectionReason: true,
  reviewedAt: true,
  book: { select: { id: true, title: true, author: true, isbn: true } },
  issuedBook: {
    select: {
      id: true,
      issuedDate: true,
      dueDate: true,
      actualReturnDate: true,
      status: true,
    },
  },
};

// Adds the catalogue category and a computed "overdue" flag to a request row.
export function presentRequest(request) {
  if (!request) return request;

  const catalogBook = request.book ? findCatalogBook(request.book.isbn) : null;

  return {
    ...request,
    book: request.book
      ? { ...request.book, category: catalogBook?.category || null }
      : request.book,
    overdue: isOverdue(request.issuedBook),
  };
}

// ======================================
// CREATE A BORROWING REQUEST
// ======================================

export async function createBorrowRequest(req, res, next) {
  try {
    const isbn = String(req.body.isbn).trim();
    const catalogBook = findCatalogBook(isbn);

    if (!catalogBook) {
      return res.status(404).json({
        success: false,
        message: "This book was not found in the library catalogue.",
      });
    }

    const dates = validateLoanDates(
      req.body.borrowDate,
      req.body.expectedReturnDate
    );

    if (dates.error) {
      return res.status(400).json({ success: false, message: dates.error });
    }

    // Make sure the book row exists (created from the trusted catalogue).
    const book = await prisma.book.upsert({
      where: { isbn: catalogBook.isbn },
      update: {},
      create: {
        isbn: catalogBook.isbn,
        title: catalogBook.title,
        author: catalogBook.author,
        totalCopies: catalogBook.copies,
        availableCopies: catalogBook.copies,
      },
      select: { id: true, availableCopies: true },
    });

    if (book.availableCopies <= 0) {
      return res.status(409).json({
        success: false,
        message: "No copies of this book are available right now.",
      });
    }

    const existing = await prisma.borrowingRequest.findFirst({
      where: {
        userId: req.user.id,
        bookId: book.id,
        status: { in: ["PENDING", "APPROVED"] },
      },
      select: { id: true },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "You already have an active request for this book.",
      });
    }

    const notes = typeof req.body.notes === "string" ? req.body.notes.trim() : "";

    const request = await prisma.borrowingRequest.create({
      data: {
        userId: req.user.id,
        bookId: book.id,
        borrowDate: dates.borrowDate,
        expectedReturnDate: dates.returnDate,
        notes: notes || null,
      },
      select: requestSelect,
    });

    return res.status(201).json({
      success: true,
      message: "Your book request has been submitted for review.",
      request: presentRequest(request),
    });
  } catch (error) {
    next(error);
  }
}

// ======================================
// LIST MY BORROWING REQUESTS
// ======================================

export async function listMyBorrowRequests(req, res, next) {
  try {
    const requests = await prisma.borrowingRequest.findMany({
      where: { userId: req.user.id },
      orderBy: { requestDate: "desc" },
      select: requestSelect,
    });

    return res.status(200).json({
      success: true,
      requests: requests.map(presentRequest),
    });
  } catch (error) {
    next(error);
  }
}

// ======================================
// CANCEL MY PENDING REQUEST
// ======================================

export async function cancelMyBorrowRequest(req, res, next) {
  try {
    const id = Number(req.params.id);

    // updateMany keeps this atomic: it only matches a still-pending request
    // that belongs to the logged-in student.
    const result = await prisma.borrowingRequest.updateMany({
      where: { id, userId: req.user.id, status: "PENDING" },
      data: { status: "CANCELLED" },
    });

    if (result.count !== 1) {
      return res.status(409).json({
        success: false,
        message: "Only your own pending requests can be cancelled.",
      });
    }

    const request = await prisma.borrowingRequest.findUnique({
      where: { id },
      select: requestSelect,
    });

    return res.status(200).json({
      success: true,
      message: "Your request has been cancelled.",
      request: presentRequest(request),
    });
  } catch (error) {
    next(error);
  }
}
