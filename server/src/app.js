import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";

import authRoutes from "./routes/auth.routes.js";
import cronRoutes from "./routes/cron.routes.js";
import borrowRoutes from "./routes/borrow.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import { resolveClientOrigins } from "./config/client-origin.js";

const uploadsDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "uploads"
);

const app = express();
const clientOrigins = resolveClientOrigins(
  process.env.FRONTEND_URL,
  process.env.NODE_ENV
);

app.set("trust proxy", 1);

// ======================================
// SECURITY MIDDLEWARE
// ======================================

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

app.use(cors({
  origin: clientOrigins,
  credentials: true,
}));

app.use((req, res, next) => {
  if (
    ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) &&
    req.get("origin") &&
    !clientOrigins.includes(req.get("origin"))
  ) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed.",
    });
  }

  next();
});

// ======================================
// BODY & COOKIE PARSER
// ======================================

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ======================================
// HEALTH CHECK
// ======================================

app.get("/api/health", (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get("/", (_req, res) => {
  res.status(200).json({ ok: true, message: "Edulab API" });
});

// Profile photos saved on disk by earlier versions of the project.
app.use("/uploads", express.static(uploadsDir, { fallthrough: true }));

// ======================================
// AUTHENTICATION ROUTES
// ======================================

app.use("/api/auth", authRoutes);
app.use("/api/cron", cronRoutes);
app.use("/api/borrow-requests", borrowRoutes);
app.use("/api/admin", adminRoutes);

// ======================================
// 404 HANDLER
// ======================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// ======================================
// GLOBAL ERROR HANDLER
// ======================================

app.use((err, _req, res, _next) => {
  console.error(err);

  res.status(err.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message,
  });
});

export default app;