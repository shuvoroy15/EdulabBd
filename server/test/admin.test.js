import assert from "node:assert/strict";
import { once } from "node:events";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import test, { after, before } from "node:test";

process.env.JWT_SECRET = "admin-test-secret-admin-test-secret-123";
process.env.NODE_ENV = "development";
process.env.BREVO_SMTP_USER = "smtp-user";
process.env.BREVO_SMTP_PASS = "smtp-pass";
process.env.EMAIL_FROM_ADDRESS = "library@example.test";

// Capture outgoing email instead of contacting a real mail server.
const sentMail = [];
let mailShouldFail = false;
nodemailer.createTransport = () => ({
  async sendMail(message) {
    if (mailShouldFail) throw new Error("SMTP is down");
    sentMail.push(message);
    return { messageId: "test" };
  },
});

const { default: app } = await import("../src/app.js");
const { default: prisma } = await import("../src/config/database.js");
const {
  approveRequest,
  getAdminStats,
  listUsers,
  markReturned,
  rejectRequest,
} = await import("../src/controllers/admin.controller.js");
const { ensureAdminAccount } = await import(
  "../src/services/admin-account.service.js"
);

const CLEAN_CODE_ISBN = "9780132350884";

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function replace(target, key, implementation) {
  const original = target[key];
  target[key] = implementation;
  return () => {
    target[key] = original;
  };
}

const throwError = (error) => {
  throw error;
};

// ---------------------------------------------------------------------------
// A tiny in-memory database for one borrowing request
// ---------------------------------------------------------------------------

function createWorld({ status = "PENDING", stock = 2 } = {}) {
  const world = {
    request: {
      id: 5,
      userId: 12,
      bookId: 7,
      status,
      requestDate: new Date("2026-12-02T09:00:00Z"),
      borrowDate: new Date("2026-12-03T00:00:00Z"),
      expectedReturnDate: new Date("2026-12-17T00:00:00Z"),
      notes: null,
      rejectionReason: null,
      reviewedAt: null,
    },
    stock,
    issued: null,
    logs: [],
  };

  const present = () => ({
    ...world.request,
    user: {
      id: 12,
      fullName: "Rahim Uddin",
      email: "rahim@example.test",
      phone: null,
      studentId: "CSE-101",
      semester: "5th",
      profilePhoto: null,
    },
    book: { id: 7, title: "Clean Code", author: "Robert C. Martin", isbn: CLEAN_CODE_ISBN },
    issuedBook: world.issued
      ? {
          id: 1,
          issuedDate: world.issued.issuedDate,
          dueDate: world.issued.dueDate,
          actualReturnDate: world.issued.actualReturnDate || null,
          status: world.issued.status || "ISSUED",
        }
      : null,
  });

  const tx = {
    borrowingRequest: {
      findUnique: async ({ where }) => (where.id === world.request.id ? present() : null),
      updateMany: async ({ where, data }) => {
        if (where.id !== world.request.id || world.request.status !== where.status) {
          return { count: 0 };
        }
        Object.assign(world.request, data);
        return { count: 1 };
      },
    },
    book: {
      updateMany: async ({ where, data }) => {
        if (where.availableCopies?.gt !== undefined && world.stock <= where.availableCopies.gt) {
          return { count: 0 };
        }
        world.stock -= data.availableCopies.decrement;
        return { count: 1 };
      },
      update: async ({ data }) => {
        world.stock += data.availableCopies.increment;
      },
    },
    issuedBook: {
      create: async ({ data }) => {
        world.issued = { ...data, status: "ISSUED" };
        return world.issued;
      },
      findUnique: async () => (world.issued ? { id: 1, bookId: 7 } : null),
      updateMany: async ({ data }) => {
        if (!world.issued || world.issued.status === "RETURNED") return { count: 0 };
        Object.assign(world.issued, data);
        return { count: 1 };
      },
    },
    activityLog: {
      create: async ({ data }) => {
        world.logs.push(data);
      },
    },
  };

  // Mimics a real transaction: if the callback throws, nothing is kept.
  const transaction = async (callback) => {
    const snapshot = structuredClone({
      request: world.request,
      stock: world.stock,
      issued: world.issued,
      logs: world.logs,
    });

    try {
      return await callback(tx);
    } catch (error) {
      Object.assign(world, snapshot);
      throw error;
    }
  };

  const restores = [
    replace(prisma, "$transaction", transaction),
    replace(prisma.borrowingRequest, "findUnique", tx.borrowingRequest.findUnique),
  ];

  return { world, restore: () => restores.forEach((restore) => restore()) };
}

// ---------------------------------------------------------------------------
// Access control (real HTTP requests through the Express app)
// ---------------------------------------------------------------------------

function tokenFor(userId, role) {
  return jwt.sign({ userId, role, tokenVersion: 0 }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "5m",
  });
}

function storedUser(role) {
  return {
    id: role === "ADMIN" ? 1 : 12,
    fullName: "Someone",
    email: "someone@example.test",
    profilePhoto: null,
    phone: null,
    studentId: null,
    semester: null,
    role,
    isVerified: true,
    isActive: true,
    tokenVersion: 0,
  };
}

test("admin routes reject visitors and students, and allow admins", async () => {
  const noLogin = await fetch(`${baseUrl}/api/admin/stats`);
  assert.equal(noLogin.status, 401);

  const restoreStudent = replace(prisma.user, "findUnique", async () => storedUser("STUDENT"));
  try {
    const asStudent = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Cookie: `edulab_token=${tokenFor(12, "STUDENT")}` },
    });
    assert.equal(asStudent.status, 403);

    const approveAsStudent = await fetch(`${baseUrl}/api/admin/requests/5/approve`, {
      method: "PATCH",
      headers: { Cookie: `edulab_token=${tokenFor(12, "STUDENT")}` },
    });
    assert.equal(approveAsStudent.status, 403);
  } finally {
    restoreStudent();
  }

  const restores = [
    replace(prisma.user, "findUnique", async () => storedUser("ADMIN")),
    replace(prisma.user, "count", async () => 4),
    replace(prisma.borrowingRequest, "count", async () => 3),
    replace(prisma.issuedBook, "count", async () => 1),
  ];
  try {
    const asAdmin = await fetch(`${baseUrl}/api/admin/stats`, {
      headers: { Cookie: `edulab_token=${tokenFor(1, "ADMIN")}` },
    });
    assert.equal(asAdmin.status, 200);
    const body = await asAdmin.json();
    assert.equal(body.stats.totalUsers, 4);
    assert.equal(body.stats.pendingRequests, 3);
  } finally {
    restores.forEach((restore) => restore());
  }
});

test("a non-numeric request id is rejected before touching the database", async () => {
  const restore = replace(prisma.user, "findUnique", async () => storedUser("ADMIN"));
  try {
    const response = await fetch(`${baseUrl}/api/admin/requests/abc/approve`, {
      method: "PATCH",
      headers: { Cookie: `edulab_token=${tokenFor(1, "ADMIN")}` },
    });
    assert.equal(response.status, 400);
  } finally {
    restore();
  }
});

// ---------------------------------------------------------------------------
// Approve / reject / return
// ---------------------------------------------------------------------------

test("approving a request issues the book and emails the student", async () => {
  sentMail.length = 0;
  mailShouldFail = false;
  const { world, restore } = createWorld({ stock: 2 });

  try {
    const response = createResponse();
    await approveRequest({ user: { id: 1 }, params: { id: "5" } }, response, throwError);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.emailSent, true);
    assert.equal(response.body.request.status, "APPROVED");
    assert.equal(world.request.status, "APPROVED");
    assert.equal(world.request.reviewedBy, 1);
    assert.equal(world.stock, 1, "one copy leaves the shelf");
    assert.equal(world.issued.userId, 12);
    assert.equal(world.issued.issuedDate.toISOString(), "2026-12-03T00:00:00.000Z");
    assert.equal(world.issued.dueDate.toISOString(), "2026-12-17T00:00:00.000Z");
    assert.equal(world.logs[0].action, "APPROVE_REQUEST");

    assert.equal(sentMail.length, 1);
    assert.equal(sentMail[0].to, "rahim@example.test");
    assert.match(sentMail[0].subject, /approved/i);
    assert.match(sentMail[0].text, /Clean Code/);
    assert.match(sentMail[0].text, /3 December 2026/);
    assert.match(sentMail[0].text, /17 December 2026/);
    assert.match(sentMail[0].html, /Rahim Uddin/);
  } finally {
    restore();
  }
});

test("the approval still stands when the email cannot be sent", async () => {
  sentMail.length = 0;
  mailShouldFail = true;
  const { world, restore } = createWorld();

  try {
    const response = createResponse();
    await approveRequest({ user: { id: 1 }, params: { id: "5" } }, response, throwError);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.emailSent, false);
    assert.match(response.body.message, /could not be sent/);
    assert.equal(world.request.status, "APPROVED");
    assert.equal(sentMail.length, 0);
  } finally {
    mailShouldFail = false;
    restore();
  }
});

test("a request cannot be approved when no copy is left, and nothing changes", async () => {
  sentMail.length = 0;
  const { world, restore } = createWorld({ stock: 0 });

  try {
    const response = createResponse();
    await approveRequest({ user: { id: 1 }, params: { id: "5" } }, response, throwError);

    assert.equal(response.statusCode, 409);
    assert.match(response.body.message, /No copies/);
    assert.equal(world.request.status, "PENDING", "status is rolled back");
    assert.equal(world.issued, null);
    assert.equal(sentMail.length, 0);
  } finally {
    restore();
  }
});

test("a request that was already handled or is missing is not approved twice", async () => {
  const { restore } = createWorld({ status: "APPROVED" });

  try {
    const again = createResponse();
    await approveRequest({ user: { id: 1 }, params: { id: "5" } }, again, throwError);
    assert.equal(again.statusCode, 409);

    const missing = createResponse();
    await approveRequest({ user: { id: 1 }, params: { id: "999" } }, missing, throwError);
    assert.equal(missing.statusCode, 404);
  } finally {
    restore();
  }
});

test("rejecting a request stores the reason and informs the student", async () => {
  sentMail.length = 0;
  mailShouldFail = false;
  const { world, restore } = createWorld({ stock: 2 });

  try {
    const response = createResponse();
    await rejectRequest(
      { user: { id: 1 }, params: { id: "5" }, body: { reason: "  Reserved for a class  " } },
      response,
      throwError
    );

    assert.equal(response.statusCode, 200);
    assert.equal(world.request.status, "REJECTED");
    assert.equal(world.request.rejectionReason, "Reserved for a class");
    assert.equal(world.stock, 2, "stock is untouched");
    assert.equal(sentMail.length, 1);
    assert.match(sentMail[0].text, /Reserved for a class/);

    const second = createResponse();
    await rejectRequest({ user: { id: 1 }, params: { id: "5" }, body: {} }, second, throwError);
    assert.equal(second.statusCode, 409);
  } finally {
    restore();
  }
});

test("marking a book as returned puts the copy back exactly once", async () => {
  mailShouldFail = false;
  const { world, restore } = createWorld({ stock: 2 });

  try {
    await approveRequest({ user: { id: 1 }, params: { id: "5" } }, createResponse(), throwError);
    assert.equal(world.stock, 1);

    const returned = createResponse();
    await markReturned({ user: { id: 1 }, params: { id: "5" } }, returned, throwError);
    assert.equal(returned.statusCode, 200);
    assert.equal(world.stock, 2);
    assert.equal(world.issued.status, "RETURNED");

    const again = createResponse();
    await markReturned({ user: { id: 1 }, params: { id: "5" } }, again, throwError);
    assert.equal(again.statusCode, 409);
    assert.equal(world.stock, 2, "no extra copy appears");
  } finally {
    restore();
  }
});

// ---------------------------------------------------------------------------
// Users and stats
// ---------------------------------------------------------------------------

test("the admin user list is searchable and never exposes password hashes", async () => {
  let args;
  const restore = replace(prisma.user, "findMany", async (received) => {
    args = received;
    return [
      {
        id: 12,
        fullName: "Rahim Uddin",
        email: "rahim@example.test",
        phone: null,
        studentId: "CSE-101",
        semester: "5th",
        profilePhoto: null,
        role: "STUDENT",
        isVerified: true,
        isActive: true,
        createdAt: new Date("2026-11-01T00:00:00Z"),
        _count: { requests: 3 },
      },
    ];
  });

  try {
    const response = createResponse();
    await listUsers({ query: { search: " rahim " } }, response, throwError);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.total, 1);
    assert.equal(response.body.users[0].requestCount, 3);
    assert.equal("_count" in response.body.users[0], false);
    assert.equal(args.where.OR.length, 3);
    assert.equal(args.where.OR[0].fullName.contains, "rahim");
    assert.equal(args.select.passwordHash, undefined);
  } finally {
    restore();
  }
});

test("admin stats report users, requests and loans", async () => {
  const restores = [
    replace(prisma.user, "count", async ({ where }) => (where.isVerified ? 8 : 10)),
    replace(prisma.borrowingRequest, "count", async (args) =>
      args?.where?.status === "PENDING" ? 2 : args?.where?.status ? 4 : 9
    ),
    replace(prisma.issuedBook, "count", async (args) => (args.where.dueDate ? 1 : 3)),
  ];

  try {
    const response = createResponse();
    await getAdminStats({}, response, throwError);
    assert.deepEqual(response.body.stats, {
      totalUsers: 10,
      verifiedUsers: 8,
      totalRequests: 9,
      pendingRequests: 2,
      approvedRequests: 4,
      rejectedRequests: 4,
      booksOnLoan: 3,
      overdueLoans: 1,
    });
  } finally {
    restores.forEach((restore) => restore());
  }
});

// ---------------------------------------------------------------------------
// Admin account creation
// ---------------------------------------------------------------------------

test("ensureAdminAccount creates a verified admin when the email is new", async () => {
  let created;
  const restores = [
    replace(prisma.user, "findUnique", async () => null),
    replace(prisma.user, "create", async ({ data }) => {
      created = data;
      return { id: 77 };
    }),
  ];

  try {
    const result = await ensureAdminAccount({
      email: "  Admin@University.EDU ",
      password: "StrongPass123",
      fullName: "Head Librarian",
    });

    assert.equal(result.action, "created");
    assert.equal(created.email, "admin@university.edu");
    assert.equal(created.role, "ADMIN");
    assert.equal(created.isVerified, true);
    assert.notEqual(created.passwordHash, "StrongPass123");
    assert.match(created.passwordHash, /^\$2[aby]\$/);
  } finally {
    restores.forEach((restore) => restore());
  }
});

test("ensureAdminAccount promotes an existing user without changing the password", async () => {
  let updated;
  const restores = [
    replace(prisma.user, "findUnique", async () => ({
      id: 12,
      role: "STUDENT",
      isVerified: true,
      isActive: true,
    })),
    replace(prisma.user, "update", async ({ data }) => {
      updated = data;
      return { id: 12 };
    }),
  ];

  try {
    const result = await ensureAdminAccount({ email: "rahim@example.test" });
    assert.equal(result.action, "updated");
    assert.equal(updated.role, "ADMIN");
    assert.equal(updated.passwordHash, undefined);
  } finally {
    restores.forEach((restore) => restore());
  }
});

test("ensureAdminAccount refuses weak passwords and bad emails", async () => {
  const restore = replace(prisma.user, "findUnique", async () => null);

  try {
    await assert.rejects(
      ensureAdminAccount({ email: "admin@university.edu", password: "short" }),
      /ADMIN_PASSWORD/
    );
    await assert.rejects(
      ensureAdminAccount({ email: "not-an-email", password: "StrongPass123" }),
      /valid email/
    );
  } finally {
    restore();
  }
});
