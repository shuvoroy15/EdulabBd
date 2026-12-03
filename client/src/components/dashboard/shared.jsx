import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Info,
  LayoutDashboard,
  Loader2,
  LogOut,
  ShieldCheck,
  X,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Dates                                                              */
/* ------------------------------------------------------------------ */

// Dates from the server are calendar days stored at 00:00 UTC.
export function formatDate(value, withYear = true) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

export function formatDateTime(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ------------------------------------------------------------------ */
/* Request status                                                     */
/* ------------------------------------------------------------------ */

// One friendly label for the combination of request + loan state.
export function getDisplayStatus(request) {
  if (request.status === "CANCELLED") {
    return { key: "cancelled", label: "Cancelled", tone: "slate" };
  }

  if (request.status === "REJECTED") {
    return { key: "rejected", label: "Rejected", tone: "red" };
  }

  if (request.status === "PENDING") {
    return { key: "pending", label: "Pending review", tone: "amber" };
  }

  if (request.issuedBook?.status === "RETURNED") {
    return { key: "returned", label: "Returned", tone: "blue" };
  }

  if (request.overdue) {
    return { key: "overdue", label: "Overdue", tone: "red" };
  }

  return { key: "approved", label: "Approved", tone: "emerald" };
}

const TONES = {
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-800",
  red: "border-red-200 bg-red-50 text-red-700",
  blue: "border-sky-200 bg-sky-50 text-sky-800",
  slate: "border-slate-200 bg-slate-100 text-slate-600",
};

const DOTS = {
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  red: "bg-red-500",
  blue: "bg-sky-500",
  slate: "bg-slate-400",
};

export function StatusBadge({ request }) {
  const status = getDisplayStatus(request);

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold ${TONES[status.tone]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOTS[status.tone]}`} />
      {status.label}
    </span>
  );
}

export function Pill({ tone = "slate", children }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                              */
/* ------------------------------------------------------------------ */

export function BookCover({ isbn, title, className = "h-20 w-14" }) {
  const [failed, setFailed] = useState(false);

  if (!isbn || failed) {
    return (
      <div
        className={`grid shrink-0 place-items-center rounded-[3px] bg-[#142B45] ${className}`}
      >
        <BookOpen size={20} className="text-[#D6A84F]" />
      </div>
    );
  }

  return (
    <img
      src={`https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`}
      alt={`${title} cover`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-[3px] bg-slate-100 object-cover shadow-md ${className}`}
    />
  );
}

export function StatCard({ icon: Icon, label, value, hint, accent = false }) {
  return (
    <div
      className={`rounded-2xl border p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md ${
        accent
          ? "border-[#D6A84F]/40 bg-gradient-to-br from-[#142B45] to-[#1d3b5d] text-white"
          : "border-slate-100 bg-white"
      }`}
    >
      <div className="flex items-center justify-between">
        <p
          className={`text-xs font-bold uppercase tracking-[0.12em] ${
            accent ? "text-[#D6A84F]" : "text-slate-400"
          }`}
        >
          {label}
        </p>
        {Icon && (
          <span
            className={`grid h-9 w-9 place-items-center rounded-xl ${
              accent ? "bg-white/10 text-[#D6A84F]" : "bg-[#F7F8FA] text-[#A47B31]"
            }`}
          >
            <Icon size={18} />
          </span>
        )}
      </div>
      <p
        className={`mt-3 font-display text-3xl font-extrabold ${
          accent ? "text-white" : "text-[#142B45]"
        }`}
      >
        {value}
      </p>
      {hint && (
        <p className={`mt-1 text-xs ${accent ? "text-white/60" : "text-slate-400"}`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function Spinner({ label = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
      <Loader2 className="animate-spin text-[#D6A84F]" size={22} />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = BookOpen, title, text, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-[#F7F8FA] text-[#A47B31]">
        <Icon size={26} />
      </span>
      <h3 className="mt-4 font-display text-lg font-bold text-[#142B45]">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-2xl border border-red-100 bg-red-50 px-6 py-10 text-center"
    >
      <AlertTriangle className="text-red-500" size={28} />
      <p className="mt-3 text-sm font-semibold text-red-700">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-xl bg-[#142B45] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1d3b5d]"
        >
          Try again
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toast messages                                                     */
/* ------------------------------------------------------------------ */

export function useToast() {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), toast.tone === "warn" ? 8000 : 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const show = (message, tone = "success") => setToast({ message, tone, id: Date.now() });

  const node = toast ? (
    <div
      key={toast.id}
      role="status"
      className="fixed inset-x-4 top-20 z-[120] mx-auto flex max-w-md items-start gap-3 rounded-2xl border bg-white p-4 shadow-2xl animate-[toastIn_.35s_ease-out] sm:left-auto sm:right-6 sm:mx-0"
      style={{
        borderColor:
          toast.tone === "error" ? "#fecaca" : toast.tone === "warn" ? "#fde68a" : "#bbf7d0",
      }}
    >
      {toast.tone === "error" ? (
        <AlertTriangle className="mt-0.5 shrink-0 text-red-500" size={20} />
      ) : toast.tone === "warn" ? (
        <Info className="mt-0.5 shrink-0 text-amber-500" size={20} />
      ) : (
        <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-500" size={20} />
      )}
      <p className="flex-1 text-sm font-medium leading-6 text-slate-700">{toast.message}</p>
      <button
        type="button"
        onClick={() => setToast(null)}
        aria-label="Dismiss message"
        className="text-slate-400 transition hover:text-slate-600"
      >
        <X size={16} />
      </button>
    </div>
  ) : null;

  return [show, node];
}

/* ------------------------------------------------------------------ */
/* Page frame (top bar shared by both dashboards)                      */
/* ------------------------------------------------------------------ */

export function DashboardShell({
  user,
  ProfileAvatar,
  current,
  onNavigate,
  onLogout,
  loggingOut,
  title,
  subtitle,
  actions,
  children,
}) {
  const isAdmin = user?.role === "ADMIN";

  const linkClass = (active) =>
    `inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
      active
        ? "bg-white/15 text-[#D6A84F]"
        : "text-white/80 hover:bg-white/10 hover:text-white"
    }`;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#202938]">
      <style>{`@keyframes toastIn{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}
@keyframes dashRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.dash-rise{animation:dashRise .6s cubic-bezier(.22,1,.36,1) both}
@media (prefers-reduced-motion: reduce){.dash-rise{animation:none}}`}</style>

      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#142B45]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="flex items-center gap-2.5 text-white"
            aria-label="Go to the EDULAB home page"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#D6A84F] text-[#142B45]">
              <BookOpen size={20} />
            </span>
            <span className="font-display text-lg font-extrabold tracking-[0.18em]">
              EDULAB
            </span>
          </button>

          <nav className="flex items-center gap-1" aria-label="Dashboard">
            <button type="button" onClick={() => onNavigate("/")} className={linkClass(false)}>
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Library</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/dashboard")}
              className={linkClass(current === "dashboard")}
            >
              <LayoutDashboard size={16} />
              <span className="hidden sm:inline">My dashboard</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate("/admin")}
                className={linkClass(current === "admin")}
              >
                <ShieldCheck size={16} />
                <span className="hidden sm:inline">Admin panel</span>
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2.5 sm:flex">
              <ProfileAvatar user={user} size="small" />
              <span className="max-w-[140px] truncate text-sm font-semibold text-white">
                {user.fullName}
              </span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">{loggingOut ? "Logging out..." : "Logout"}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="border-b border-slate-200/70 bg-gradient-to-b from-[#142B45] to-[#1d3b5d] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 pb-10 pt-8 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div className="dash-rise">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#D6A84F]">
              {isAdmin && current === "admin" ? "Administration" : "Student area"}
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-2 max-w-2xl text-sm text-white/70">{subtitle}</p>}
          </div>
          {actions && <div className="dash-rise flex flex-wrap gap-3">{actions}</div>}
        </div>
      </div>

      <main className="mx-auto -mt-5 max-w-7xl px-4 pb-16 sm:px-6">{children}</main>
    </div>
  );
}
