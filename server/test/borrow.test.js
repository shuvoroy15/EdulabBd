import assert from "node:assert/strict";
import test from "node:test";
import prisma from "../src/config/database.js";
import {
  cancelMyBorrowRequest,
  createBorrowRequest,
  listMyBorrowRequests,
} from "../src/controllers/borrow.controller.js";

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

function isoDateInDays(days) {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

const CLEAN_CODE_ISBN = "9780132350884";

test("a logged-in student can request a catalogue book", async () => {
  let createdData;
  const restores = [
    replace(prisma.book, "upsert", async () => ({ id: 7 })),
    replace(prisma.borrowingRequest, "findFirst", async () => null),
    replace(prisma.borrowingRequest, "create", async ({ data }) => {
      createdData = data;
      return { id: 1, status: "PENDING", ...data };
    }),
  ];

  try {
    const response = createResponse();
    await createBorrowRequest(
      {
        user: { id: 12 },
        body: {
          isbn: CLEAN_CODE_ISBN,
          borrowDate: isoDateInDays(1),
          expectedReturnDate: isoDateInDays(15),
          notes: "  For my project  ",
        },
      },
      response,
      (error) => {
        throw error;
      }
    );

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.success, true);
    assert.equal(createdData.userId, 12);
    assert.equal(createdData.bookId, 7);
    assert.equal(createdData.notes, "For my project");
    assert.equal(
      createdData.borrowDate.toISOString().slice(0, 10),
      isoDateInDays(1)
    );
    assert.equal(
      createdData.expectedReturnDate.toISOString().slice(0, 10),
      isoDateInDays(15)
    );
  } finally {
    restores.forEach((restore) => restore());
  }
});

test("unknown books and bad dates are rejected", async () => {
  const unknown = createResponse();
  await createBorrowRequest(
    {
      user: { id: 12 },
      body: {
        isbn: "0000000000000",
        borrowDate: isoDateInDays(1),
        expectedReturnDate: isoDateInDays(7),
      },
    },
    unknown,
    (error) => {
      throw error;
    }
  );
  assert.equal(unknown.statusCode, 404);

  const badPairs = [
    [-5, 3], // borrow date in the past
    [1, 1], // return on the borrow date
    [5, 2], // return before the borrow date
    [1, 45], // loan longer than 30 days
    [40, 45], // borrow date too far ahead
  ];

  for (const [borrowDays, returnDays] of badPairs) {
    const response = createResponse();
    await createBorrowRequest(
      {
        user: { id: 12 },
        body: {
          isbn: CLEAN_CODE_ISBN,
          borrowDate: isoDateInDays(borrowDays),
          expectedReturnDate: isoDateInDays(returnDays),
        },
      },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(
      response.statusCode,
      400,
      `borrow ${borrowDays} / return ${returnDays} days away`
    );
  }
});

test("a book with no available copies cannot be requested", async () => {
  const restores = [
    replace(prisma.book, "upsert", async () => ({ id: 7, availableCopies: 0 })),
    replace(prisma.borrowingRequest, "create", async () => {
      throw new Error("create must not be called without stock");
    }),
  ];

  try {
    const response = createResponse();
    await createBorrowRequest(
      {
        user: { id: 12 },
        body: {
          isbn: CLEAN_CODE_ISBN,
          borrowDate: isoDateInDays(1),
          expectedReturnDate: isoDateInDays(8),
        },
      },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 409);
    assert.match(response.body.message, /No copies/);
  } finally {
    restores.forEach((restore) => restore());
  }
});

test("a duplicate active request for the same book returns 409", async () => {
  const restores = [
    replace(prisma.book, "upsert", async () => ({ id: 7 })),
    replace(prisma.borrowingRequest, "findFirst", async () => ({ id: 99 })),
    replace(prisma.borrowingRequest, "create", async () => {
      throw new Error("create must not be called for duplicates");
    }),
  ];

  try {
    const response = createResponse();
    await createBorrowRequest(
      {
        user: { id: 12 },
        body: {
          isbn: CLEAN_CODE_ISBN,
          borrowDate: isoDateInDays(1),
          expectedReturnDate: isoDateInDays(10),
        },
      },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 409);
  } finally {
    restores.forEach((restore) => restore());
  }
});

test("students only list their own requests", async () => {
  let whereClause;
  const restore = replace(prisma.borrowingRequest, "findMany", async (args) => {
    whereClause = args.where;
    return [{ id: 1 }];
  });

  try {
    const response = createResponse();
    await listMyBorrowRequests({ user: { id: 12 } }, response, (error) => {
      throw error;
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(whereClause, { userId: 12 });
    assert.equal(response.body.requests.length, 1);
  } finally {
    restore();
  }
});

test("students can cancel only their own pending requests", async () => {
  let updateArgs;
  const restores = [
    replace(prisma.borrowingRequest, "updateMany", async (args) => {
      updateArgs = args;
      return { count: 1 };
    }),
    replace(prisma.borrowingRequest, "findUnique", async () => ({
      id: 5,
      status: "CANCELLED",
      book: { id: 7, title: "Clean Code", author: "Robert C. Martin", isbn: CLEAN_CODE_ISBN },
      issuedBook: null,
    })),
  ];

  try {
    const response = createResponse();
    await cancelMyBorrowRequest(
      { user: { id: 12 }, params: { id: "5" } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 200);
    assert.deepEqual(updateArgs.where, { id: 5, userId: 12, status: "PENDING" });
    assert.equal(response.body.request.status, "CANCELLED");
  } finally {
    restores.forEach((restore) => restore());
  }

  const restoreNoMatch = replace(prisma.borrowingRequest, "updateMany", async () => ({
    count: 0,
  }));

  try {
    const response = createResponse();
    await cancelMyBorrowRequest(
      { user: { id: 12 }, params: { id: "6" } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(response.statusCode, 409);
  } finally {
    restoreNoMatch();
  }
});
