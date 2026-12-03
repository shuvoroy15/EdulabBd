import prisma from "../config/database.js";
import {
  presentRequest,
  requestSelect,
} from "./borrow.controller.js";
import { startOfTodayUtc } from "../utils/loan-dates.js";
import {
  sendBorrowApprovedEmail,
  sendBorrowRejectedEmail,
} from "../services/borrow-email.service.js";

const DEFAULT_LOAN_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
const REQUEST_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"];

// An error whose message is safe to show to the admin.
class AdminError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

function handleError(error, res, next) {
  if (error instanceof AdminError) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
    });
  }

  return next(error);
}

const adminRequestSelect = {
  ...requestSelect,
  createdAt: true,
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      studentId: true,
      semester: true,
      profilePhoto: true,
    },
  },
};

async function loadAdminRequest(id) {
  const request = await prisma.borrowingRequest.findUnique({
    where: { id },
    select: adminRequestSelect,
  });

  return presentRequest(request);
}

function logAdminAction(tx, adminId, action, entityId, description) {
  return tx.activityLog.create({
    data: {
      adminId,
      action,
      entityType: "BorrowingRequest",
      entityId,
      description,
    },
  });
}

// ======================================
// DASHBOARD NUMBERS
// ======================================

export async function getAdminStats(_req, res, next) {
  try {
    const today = startOfTodayUtc();
    const stillOut = { in: ["ISSUED", "OVERDUE"] };

    const [
      totalUsers,
      verifiedUsers,
      totalRequests,
      pendingRequests,
      approvedRequests,
      rejectedRequests,
      booksOnLoan,
      overdueLoans,
    ] = await Promise.all([
      prisma.user.count({ where: { role: "STUDENT" } }),
      prisma.user.count({ where: { role: "STUDENT", isVerified: true } }),
      prisma.borrowingRequest.count(),
      prisma.borrowingRequest.count({ where: { status: "PENDING" } }),
      prisma.borrowingRequest.count({ where: { status: "APPROVED" } }),
      prisma.borrowingRequest.count({ where: { status: "REJECTED" } }),
      prisma.issuedBook.count({ where: { status: stillOut } }),
      prisma.issuedBook.count({
        where: { status: stillOut, dueDate: { lt: today } },
      }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        verifiedUsers,
        totalRequests,
        pendingRequests,
        approvedRequests,
        rejectedRequests,
        booksOnLoan,
        overdueLoans,
      },
    });
  } catch (error) {
    next(error);
  }
}

// ======================================
// LIST REQUESTS
// ======================================

export async function listAdminRequests(req, res, next) {
  try {
    const status = String(req.query.status || "").toUpperCase();
    const where = REQUEST_STATUSES.includes(status) ? { status } : {};

    const requests = await prisma.borrowingRequest.findMany({
      where,
      orderBy: { requestDate: "desc" },
      take: 500,
      select: adminRequestSelect,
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
// APPROVE A REQUEST (+ CONFIRMATION EMAIL)
// ======================================

export async function approveRequest(req, res, next) {
  try {
    const id = Number(req.params.id);
    const adminId = req.user.id;

    // Everything below succeeds or fails together: the request status, the
    // reduced stock and the issued-book record can never get out of sync.
    await prisma.$transaction(async (tx) => {
      const request = await tx.borrowingRequest.findUnique({
        where: { id },
        select: {
          id: true,
          userId: true,
          bookId: true,
          status: true,
          borrowDate: true,
          expectedReturnDate: true,
        },
      });

      if (!request) {
        throw new AdminError(404, "Request not found.");
      }

      const claimed = await tx.borrowingRequest.updateMany({
        where: { id, status: "PENDING" },
        data: {
          status: "APPROVED",
          reviewedBy: adminId,
          reviewedAt: new Date(),
          rejectionReason: null,
        },
      });

      if (claimed.count !== 1) {
        throw new AdminError(
          409,
          "This request has already been handled."
        );
      }

      const stock = await tx.book.updateMany({
        where: { id: request.bookId, availableCopies: { gt: 0 } },
        data: { availableCopies: { decrement: 1 } },
      });

      if (stock.count !== 1) {
        throw new AdminError(
          409,
          "No copies of this book are available, so the request cannot be approved."
        );
      }

      const issuedDate = request.borrowDate || startOfTodayUtc();
      const dueDate =
        request.expectedReturnDate ||
        new Date(issuedDate.getTime() + DEFAULT_LOAN_DAYS * DAY_MS);

      await tx.issuedBook.create({
        data: {
          requestId: id,
          userId: request.userId,
          bookId: request.bookId,
          issuedDate,
          dueDate,
        },
      });

      await logAdminAction(
        tx,
        adminId,
        "APPROVE_REQUEST",
        id,
        `Approved borrowing request #${id}.`
      );
    });

    const request = await loadAdminRequest(id);

    // The confirmation email is sent after the database work is safely saved.
    // If the mail server is down the approval still stands; the admin is told.
    let emailSent = false;

    try {
      await sendBorrowApprovedEmail({
        to: request.user.email,
        name: request.user.fullName,
        requestId: request.id,
        bookTitle: request.book.title,
        bookAuthor: request.book.author,
        borrowDate: request.issuedBook?.issuedDate || request.borrowDate,
        dueDate: request.issuedBook?.dueDate || request.expectedReturnDate,
      });
      emailSent = true;
    } catch (mailError) {
      console.error("Approval email failed:", mailError.message);
    }

    return res.status(200).json({
      success: true,
      emailSent,
      message: emailSent
        ? "Request approved. A confirmation email was sent to the student."
        : "Request approved, but the confirmation email could not be sent. Please contact the student directly.",
      request,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ======================================
// REJECT A REQUEST
// ======================================

export async function rejectRequest(req, res, next) {
  try {
    const id = Number(req.params.id);
    const reason =
      typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.borrowingRequest.updateMany({
        where: { id, status: "PENDING" },
        data: {
          status: "REJECTED",
          reviewedBy: req.user.id,
          reviewedAt: new Date(),
          rejectionReason: reason || null,
        },
      });

      if (claimed.count !== 1) {
        const exists = await tx.borrowingRequest.findUnique({
          where: { id },
          select: { id: true },
        });

        throw new AdminError(
          exists ? 409 : 404,
          exists
            ? "This request has already been handled."
            : "Request not found."
        );
      }

      await logAdminAction(
        tx,
        req.user.id,
        "REJECT_REQUEST",
        id,
        `Rejected borrowing request #${id}.`
      );
    });

    const request = await loadAdminRequest(id);

    let emailSent = false;

    try {
      await sendBorrowRejectedEmail({
        to: request.user.email,
        name: request.user.fullName,
        requestId: request.id,
        bookTitle: request.book.title,
        reason,
      });
      emailSent = true;
    } catch (mailError) {
      console.error("Rejection email failed:", mailError.message);
    }

    return res.status(200).json({
      success: true,
      emailSent,
      message: emailSent
        ? "Request rejected. The student has been informed by email."
        : "Request rejected, but the email to the student could not be sent.",
      request,
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ======================================
// MARK A BOOK AS RETURNED
// ======================================

export async function markReturned(req, res, next) {
  try {
    const id = Number(req.params.id);

    await prisma.$transaction(async (tx) => {
      const issued = await tx.issuedBook.findUnique({
        where: { requestId: id },
        select: { id: true, bookId: true },
      });

      if (!issued) {
        throw new AdminError(404, "This request has no issued book.");
      }

      const claimed = await tx.issuedBook.updateMany({
        where: { id: issued.id, status: { in: ["ISSUED", "OVERDUE"] } },
        data: { status: "RETURNED", actualReturnDate: new Date() },
      });

      if (claimed.count !== 1) {
        throw new AdminError(409, "This book was already marked as returned.");
      }

      await tx.book.update({
        where: { id: issued.bookId },
        data: { availableCopies: { increment: 1 } },
      });

      await logAdminAction(
        tx,
        req.user.id,
        "RETURN_BOOK",
        id,
        `Marked the book of request #${id} as returned.`
      );
    });

    return res.status(200).json({
      success: true,
      message: "The book was marked as returned and is available again.",
      request: await loadAdminRequest(id),
    });
  } catch (error) {
    return handleError(error, res, next);
  }
}

// ======================================
// LIST USERS
// ======================================

export async function listUsers(req, res, next) {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";

    const where = search
      ? {
          OR: [
            { fullName: { contains: search } },
            { email: { contains: search } },
            { studentId: { contains: search } },
          ],
        }
      : {};

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        studentId: true,
        semester: true,
        profilePhoto: true,
        role: true,
        isVerified: true,
        isActive: true,
        createdAt: true,
        _count: { select: { requests: true } },
      },
    });

    return res.status(200).json({
      success: true,
      total: users.length,
      users: users.map(({ _count, ...user }) => ({
        ...user,
        requestCount: _count.requests,
      })),
    });
  } catch (error) {
    next(error);
  }
}
