import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  BookMarked,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  History,
  Library,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  GraduationCap,
  IdCard,
  X,
} from "lucide-react";

import api from "../services/api";
import {
  BookCover,
  DashboardShell,
  EmptyState,
  ErrorState,
  Spinner,
  StatCard,
  StatusBadge,
  formatDate,
  getDisplayStatus,
  useToast,
} from "../components/dashboard/shared.jsx";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "returned", label: "Returned" },
  { key: "closed", label: "Rejected / cancelled" },
];

function matchesFilter(request, filter) {
  const { key } = getDisplayStatus(request);

  switch (filter) {
    case "pending":
      return key === "pending";
    case "approved":
      return key === "approved" || key === "overdue";
    case "returned":
      return key === "returned";
    case "closed":
      return key === "rejected" || key === "cancelled";
    default:
      return true;
  }
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#F7F8FA] text-[#A47B31]">
        <Icon size={16} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">{label}</p>
        <p className="break-words text-sm font-semibold text-[#142B45]">{value}</p>
      </div>
    </div>
  );
}

function RequestCard({ request, onCancel, cancelling }) {
  const [confirming, setConfirming] = useState(false);
  const status = getDisplayStatus(request);
  const returnedOn = request.issuedBook?.actualReturnDate;

  return (
    <article className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition duration-300 hover:shadow-md sm:p-5">
      <div className="flex gap-4">
        <BookCover isbn={request.book.isbn} title={request.book.title} className="h-24 w-16" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              {request.book.category && (
                <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#B58A35]">
                  {request.book.category}
                </p>
              )}
              <h3 className="font-display text-base font-bold leading-6 text-[#142B45] sm:text-lg">
                {request.book.title}
              </h3>
              <p className="text-sm text-slate-500">By {request.book.author}</p>
            </div>
            <StatusBadge request={request} />
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">
                Request
              </dt>
              <dd className="font-semibold text-[#142B45]">#{request.id}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">
                Requested on
              </dt>
              <dd className="font-semibold text-[#142B45]">{formatDate(request.requestDate)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">
                Borrow date
              </dt>
              <dd className="font-semibold text-[#142B45]">{formatDate(request.borrowDate)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">
                {returnedOn ? "Returned on" : "Return date"}
              </dt>
              <dd
                className={`font-semibold ${
                  status.key === "overdue" ? "text-red-600" : "text-[#142B45]"
                }`}
              >
                {formatDate(returnedOn || request.expectedReturnDate)}
              </dd>
            </div>
          </dl>

          {status.key === "approved" && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
              Approved! Collect the book from the library desk on your borrow date and bring
              your student ID.
            </p>
          )}

          {status.key === "overdue" && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              This book is overdue. Please return it to the library as soon as possible.
            </p>
          )}

          {request.status === "REJECTED" && (
            <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {request.rejectionReason
                ? `Reason: ${request.rejectionReason}`
                : "The library could not approve this request."}
            </p>
          )}

          {request.notes && (
            <p className="mt-3 text-xs text-slate-500">
              <span className="font-bold text-slate-600">Your note:</span> {request.notes}
            </p>
          )}

          {request.status === "PENDING" && (
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              {confirming ? (
                <>
                  <span className="mr-1 text-xs font-semibold text-slate-500">
                    Cancel this request?
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    disabled={cancelling}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Keep it
                  </button>
                  <button
                    type="button"
                    onClick={() => onCancel(request.id)}
                    disabled={cancelling}
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                  >
                    {cancelling ? "Cancelling..." : "Yes, cancel"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <X size={14} />
                  Cancel request
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default function StudentDashboard({
  user,
  ProfileAvatar,
  onNavigate,
  onLogout,
  loggingOut,
  onEditProfile,
}) {
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [cancellingId, setCancellingId] = useState(null);
  const [showToast, toastNode] = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/borrow-requests/mine");
      setRequests(response.requests || []);
    } catch (loadError) {
      setError(loadError.message || "Unable to load your requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cancelRequest = async (id) => {
    setCancellingId(id);

    try {
      const response = await api.patch(`/borrow-requests/${id}/cancel`);
      setRequests((current) =>
        current.map((item) => (item.id === id ? response.request : item))
      );
      showToast("Your request has been cancelled.");
    } catch (cancelError) {
      showToast(cancelError.message || "Unable to cancel the request.", "error");
      load();
    } finally {
      setCancellingId(null);
    }
  };

  const stats = useMemo(() => {
    const list = requests || [];
    const count = (...keys) =>
      list.filter((item) => keys.includes(getDisplayStatus(item).key)).length;

    return {
      total: list.length,
      pending: count("pending"),
      borrowed: count("approved", "overdue"),
      returned: count("returned"),
      overdue: count("overdue"),
    };
  }, [requests]);

  const visible = useMemo(
    () => (requests || []).filter((item) => matchesFilter(item, filter)),
    [requests, filter]
  );

  const firstName = (user.fullName || "Student").split(" ")[0];

  return (
    <DashboardShell
      user={user}
      ProfileAvatar={ProfileAvatar}
      current="dashboard"
      onNavigate={onNavigate}
      onLogout={onLogout}
      loggingOut={loggingOut}
      title={`Welcome back, ${firstName}`}
      subtitle="Your profile, your book requests and their status, all in one place."
      actions={
        <button
          type="button"
          onClick={() => onNavigate("/#collections")}
          className="inline-flex items-center gap-2 rounded-full bg-[#D6A84F] px-5 py-2.5 text-sm font-bold text-[#142B45] shadow-lg transition hover:-translate-y-0.5 hover:bg-[#e5bd70]"
        >
          <Library size={17} />
          Browse books
        </button>
      }
    >
      {toastNode}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* PROFILE */}
        <aside className="dash-rise h-fit rounded-3xl border border-slate-100 bg-white p-6 shadow-sm lg:sticky lg:top-24">
          <div className="flex flex-col items-center text-center">
            <div className="rounded-full ring-4 ring-[#D6A84F]/30">
              <ProfileAvatar key={user.profilePhoto || "none"} user={user} size="large" />
            </div>
            <h2 className="mt-4 font-display text-xl font-extrabold text-[#142B45]">
              {user.fullName}
            </h2>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              <BadgeCheck size={14} />
              {user.role === "ADMIN" ? "Administrator" : "Verified student"}
            </span>
          </div>

          <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            <InfoRow icon={Mail} label="Email" value={user.email} />
            <InfoRow icon={IdCard} label="Student ID" value={user.studentId || "Not added yet"} />
            <InfoRow icon={Phone} label="Phone" value={user.phone || "Not added yet"} />
            <InfoRow icon={GraduationCap} label="Semester" value={user.semester || "Not added yet"} />
            <InfoRow icon={CalendarDays} label="Member since" value={formatDate(user.createdAt)} />
          </div>

          <button
            type="button"
            onClick={onEditProfile}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#142B45] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d3b5d]"
          >
            <Pencil size={16} />
            Edit profile
          </button>
        </aside>

        {/* REQUESTS */}
        <section className="min-w-0 space-y-6">
          <div className="dash-rise grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard icon={BookMarked} label="Requests" value={stats.total} hint="All time" accent />
            <StatCard icon={Clock} label="Pending" value={stats.pending} hint="Waiting for review" />
            <StatCard icon={BookOpen} label="Borrowed" value={stats.borrowed} hint="Approved & with you" />
            <StatCard icon={History} label="Returned" value={stats.returned} hint="Completed" />
          </div>

          {stats.overdue > 0 && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <AlertTriangle className="mt-0.5 shrink-0" size={20} />
              <p>
                <span className="font-bold">
                  You have {stats.overdue} overdue {stats.overdue === 1 ? "book" : "books"}.
                </span>{" "}
                Please return {stats.overdue === 1 ? "it" : "them"} to the library as soon as possible.
              </p>
            </div>
          )}

          <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold text-[#142B45]">
                My book requests
              </h2>
              <button
                type="button"
                onClick={load}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter requests">
              {FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.key}
                  onClick={() => setFilter(item.key)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    filter === item.key
                      ? "bg-[#142B45] text-white"
                      : "bg-[#F7F8FA] text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-4">
              {loading && !requests ? (
                <Spinner label="Loading your requests..." />
              ) : error && !requests ? (
                <ErrorState message={error} onRetry={load} />
              ) : requests.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="You have not requested any books yet"
                  text="Find a book you like in the collection and send your first request."
                  action={
                    <button
                      type="button"
                      onClick={() => onNavigate("/#collections")}
                      className="rounded-xl bg-[#142B45] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d3b5d]"
                    >
                      Browse the collection
                    </button>
                  }
                />
              ) : visible.length === 0 ? (
                <EmptyState
                  icon={BookMarked}
                  title="No requests in this view"
                  text="Try another filter to see your other requests."
                />
              ) : (
                visible.map((request) => (
                  <RequestCard
                    key={request.id}
                    request={request}
                    onCancel={cancelRequest}
                    cancelling={cancellingId === request.id}
                  />
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
