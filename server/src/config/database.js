
import { PrismaClient } from "@prisma/client";

const prismaGlobal = globalThis;

const prisma = prismaGlobal.prisma || new PrismaClient({
  log:
    process.env.NODE_ENV === "development"
      ? ["warn", "error"]
      : ["error"],
});

prismaGlobal.prisma = prisma;

export default prisma;
