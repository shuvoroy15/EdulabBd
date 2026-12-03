import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Inbox,
  LayoutGrid,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";

import api from "../services/api";
import {
  BookCover,
  DashboardShell,
  EmptyState,
  ErrorState,
  Pill,
  Spinner,
  StatCard,
  StatusBadge,
  formatDate,
  getDisplayStatus,
  useToast,
} from "../components/dashboard/shared.jsx";

const TABS = [
  { key: "overview", label: "Overview", icon: LayoutGrid },
  { key: "requests", label: "Requests", icon: Inbox },
  { key: "users", label: "Users", icon: Users },
];

const REQUEST_FILTERS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "returned", label: "Returned" },
  { key: "closed", label: "Rejected / cancelled" },
  { key: "all", label: "All" },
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

/* ------------------------------------------------------------------ */
/* Reject dialog                                                      */
/* ------------------------------------------------------------------ */

function RejectDialog({ request, busy, onCancel, onConfirm }) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    window.__lenis?.stop();
    const onKey = (event) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.__lenis?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onCancel]);

  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-[#0A1828]/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-title"
        data-lenis-prevent
        className="max-h-[94dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-7"
      >
        <h2 id="reject-title" className="font-display text-xl font-extrabold text-[#142B45]">
          Reject this request?
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          <span className="font-semibold text-slate-700">{request.user.fullName}</span> asked for{" "}
          <span className="font-semibold text-slate-700">{request.book.title}</span>. They will get
          an email with your reason.
        </p>

        <label className="mt-5 block text-sm font-semibold text-slate-700">
          Reason (optional)
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            rows={4}
            autoFocus
            placeholder="For example: all copies are reserved for a course this week."
            className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-[#142B45] outline-none transition focus:border-[#D6A84F] focus:bg-white focus:ring-4 focus:ring-[#D6A84F]/15"
          />
        </label>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Go back
          </button>
          <button
            type="button"
            onClick={() => onConfirm(reason)}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            {busy ? "Rejecting..." : "Reject request"}
          </button>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* One request row                                                    */
/* ------------------------------------------------------------------ */

function RequestRow({ request, busyAction, onApprove, onReject, onReturn, compact = false }) {
  const status = getDisplayStatus(request);
  const busy = Boolean(busyAction);

  return (
    <article className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition duration-300 hover:shadow-md sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 gap-4">
          <BookCover isbn={request.book.isbn} title={request.book.title} className="h-20 w-14" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">
              Request #{request.id} · {formatDate(request.requestDate)}
            </p>
            <h3 className="font-display text-base font-bold leading-6 text-[#142B45]">
              {request.book.title}
            </h3>
            <p className="text-xs text-slate-500">By {request.book.author}</p>
            <p className="mt-2 text-sm font-semibold text-[#142B45]">
              {request.user.fullName}
              {request.user.studentId && (
                <span className="ml-2 font-medium text-slate-400">· {request.user.studentId}</span>
              )}
            </p>
            <p className="break-all text-xs text-slate-500">{request.user.email}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm lg:w-64 lg:shrink-0">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">
              Borrow date
            </p>
            <p className="font-semibold text-[#142B45]">{formatDate(request.borrowDate)}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">
              Return date
            </p>
            <p
              className={`font-semibold ${
                status.key === "overdue" ? "text-red-600" : "text-[#142B45]"
              }`}
            >
              {formatDate(request.expectedReturnDate)}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start gap-3 lg:w-52 lg:shrink-0 lg:items-end">
          <StatusBadge request={request} />

          {request.status === "PENDING" && (
            <div className="flex w-full gap-2 lg:justify-end">
              <button
                type="button"
                onClick={() => onApprove(request)}
                disabled={busy}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60 lg:flex-none"
              >
                {busyAction === "approve" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Check size={15} />
                )}
                Accept
              </button>
              <button
                type="button"
                onClick={() => onReject(request)}
                disabled={busy}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-60 lg:flex-none"
              >
                <X size={15} />
                Reject
              </button>
            </div>
          )}

          {request.status === "APPROVED" && request.issuedBook?.status !== "RETURNED" && (
            <button
              type="button"
              onClick={() => onReturn(request)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#142B45] transition hover:bg-[#F7F8FA] disabled:opacity-60"
            >
              {busyAction === "return" ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <RotateCcw size={15} />
              )}
              Mark returned
            </button>
          )}
        </div>
      </div>

      {!compact && (request.notes || request.rejectionReason) && (
        <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
          {request.notes && (
            <p>
              <span className="font-bold text-slate-600">Student note:</span> {request.notes}
            </p>
          )}
          {request.rejectionReason && (
            <p>
              <span className="font-bold text-slate-600">Rejection reason:</span>{" "}
              {request.rejectionReason}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Users table                                                        */
/* ------------------------------------------------------------------ */

function UsersTab({ ProfileAvatar }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/admin/users");
      setUsers(response.users || []);
    } catch (loadError) {
      setError(loadError.message || "Unable to load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users || [];

    return (users || []).filter((person) =>
      [person.fullName, person.email, person.studentId, person.phone]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [users, search]);

  return (
    <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#142B45]">Registered users</h2>
          <p className="text-sm text-slate-500">
            {users ? `${visible.length} of ${users.length} users` : "Everyone who signed up"}
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <label className="relative block flex-1 sm:w-72">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email or student ID"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-[#142B45] outline-none transition focus:border-[#D6A84F] focus:bg-white focus:ring-4 focus:ring-[#D6A84F]/15"
            />
          </label>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            aria-label="Refresh users"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="mt-5">
        {loading && !users ? (
          <Spinner label="Loading users..." />
        ) : error && !users ? (
          <ErrorState message={error} onRetry={load} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Users}
            title={users?.length ? "No users match your search" : "No users yet"}
            text={users?.length ? "Try a different name, email or student ID." : undefined}
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-100">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-[#F7F8FA] text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Student ID</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-center">Requests</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((person) => (
                  <tr key={person.id} className="transition hover:bg-[#F7F8FA]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProfileAvatar
                          key={person.profilePhoto || `u${person.id}`}
                          user={person}
                          size="normal"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#142B45]">{person.fullName}</p>
                          <p className="truncate text-xs text-slate-500">{person.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{person.studentId || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{person.phone || "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{person.semester || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDate(person.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-[#142B45]">
                      {person.requestCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {person.role === "ADMIN" && <Pill tone="blue">Admin</Pill>}
                        <Pill tone={person.isVerified ? "emerald" : "amber"}>
                          {person.isVerified ? "Verified" : "Unverified"}
                        </Pill>
                        {!person.isActive && <Pill tone="red">Disabled</Pill>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function AdminPanel({ user, ProfileAvatar, onNavigate, onLogout, loggingOut }) {
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState({}); // { [requestId]: "approve" | "reject" | "return" }
  const [rejecting, setRejecting] = useState(null);
  const [showToast, toastNode] = useToast();
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [statsResponse, requestsResponse] = await Promise.all([
        api.get("/admin/stats"),
        api.get("/admin/requests"),
      ]);

      if (!mounted.current) return;
      setStats(statsResponse.stats);
      setRequests(requestsResponse.requests || []);
    } catch (loadError) {
      if (mounted.current) {
        setError(loadError.message || "Unable to load the admin data.");
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refreshStats = useCallback(async () => {
    try {
      const response = await api.get("/admin/stats");
      if (mounted.current) setStats(response.stats);
    } catch {
      /* the list is already up to date; the numbers refresh on the next load */
    }
  }, []);

  const runAction = async (request, action, path, body) => {
    setBusy((current) => ({ ...current, [request.id]: action }));

    try {
      const response = await api.patch(`/admin/requests/${request.id}/${path}`, body);

      setRequests((current) =>
        current.map((item) => (item.id === request.id ? response.request : item))
      );
      showToast(response.message, response.emailSent === false ? "warn" : "success");
      refreshStats();
      return true;
    } catch (actionError) {
      showToast(actionError.message || "That action failed. Please try again.", "error");
      // Someone else may have handled it already: show the latest state.
      load();
      return false;
    } finally {
      setBusy((current) => {
        const next = { ...current };
        delete next[request.id];
        return next;
      });
    }
  };

  const approve = (request) => runAction(request, "approve", "approve");
  const markReturned = (request) => runAction(request, "return", "return");

  const confirmReject = async (reason) => {
    const request = rejecting;
    await runAction(request, "reject", "reject", { reason });
    if (mounted.current) setRejecting(null);
  };

  const pending = useMemo(
    () => (requests || []).filter((item) => item.status === "PENDING"),
    [requests]
  );

  const visibleRequests = useMemo(() => {
    const term = search.trim().toLowerCase();

    return (requests || []).filter((item) => {
      if (!matchesFilter(item, filter)) return false;
      if (!term) return true;

      return [
        item.book.title,
        item.book.author,
        item.user.fullName,
        item.user.email,
        item.user.studentId,
        `#${item.id}`,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [requests, filter, search]);

  const filterCount = (key) => (requests || []).filter((item) => matchesFilter(item, key)).length;

  const rowProps = {
    onApprove: approve,
    onReject: setRejecting,
    onReturn: markReturned,
  };

  return (
    <DashboardShell
      user={user}
      ProfileAvatar={ProfileAvatar}
      current="admin"
      onNavigate={onNavigate}
      onLogout={onLogout}
      loggingOut={loggingOut}
      title="Admin panel"
      subtitle="Review book requests, confirm borrowers by email and keep an eye on your users."
      actions={
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      }
    >
      {toastNode}

      {rejecting && (
        <RejectDialog
          request={rejecting}
          busy={busy[rejecting.id] === "reject"}
          onCancel={() => setRejecting(null)}
          onConfirm={confirmReject}
        />
      )}

      <div
        role="tablist"
        aria-label="Admin sections"
        className="dash-rise mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-slate-100 bg-white p-1.5 shadow-sm"
      >
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`relative inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-bold transition ${
              tab === key
                ? "bg-[#142B45] text-white shadow"
                : "text-slate-500 hover:bg-[#F7F8FA] hover:text-[#142B45]"
            }`}
          >
            <Icon size={16} />
            {label}
            {key === "requests" && pending.length > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#D6A84F] px-1.5 text-[11px] font-extrabold text-[#142B45]">
                {pending.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "users" ? (
        <UsersTab ProfileAvatar={ProfileAvatar} />
      ) : loading && !requests ? (
        <Spinner label="Loading the admin data..." />
      ) : error && !requests ? (
        <ErrorState message={error} onRetry={load} />
      ) : tab === "overview" ? (
        <div className="space-y-6">
          <div className="dash-rise grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              icon={Users}
              label="Total users"
              value={stats?.totalUsers ?? "—"}
              hint={stats ? `${stats.verifiedUsers} verified` : undefined}
              accent
            />
            <StatCard
              icon={Clock}
              label="Pending requests"
              value={stats?.pendingRequests ?? "—"}
              hint="Waiting for you"
            />
            <StatCard
              icon={BookOpen}
              label="Books on loan"
              value={stats?.booksOnLoan ?? "—"}
              hint="Currently borrowed"
            />
            <StatCard
              icon={AlertTriangle}
              label="Overdue"
              value={stats?.overdueLoans ?? "—"}
              hint="Past the return date"
            />
            <StatCard
              icon={BookMarked}
              label="All requests"
              value={stats?.totalRequests ?? "—"}
              hint="Since the start"
            />
            <StatCard
              icon={CheckCircle2}
              label="Approved"
              value={stats?.approvedRequests ?? "—"}
              hint="Requests accepted"
            />
            <StatCard
              icon={XCircle}
              label="Rejected"
              value={stats?.rejectedRequests ?? "—"}
              hint="Requests declined"
            />
            <StatCard
              icon={UserCheck}
              label="Verified users"
              value={stats?.verifiedUsers ?? "—"}
              hint="Email confirmed"
            />
          </div>

          <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#142B45]">
                  Waiting for your decision
                </h2>
                <p className="text-sm text-slate-500">
                  Accepting a request sends the student a confirmation email automatically.
                </p>
              </div>
              {pending.length > 5 && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter("pending");
                    setTab("requests");
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-[#142B45] transition hover:bg-[#F7F8FA]"
                >
                  View all {pending.length}
                </button>
              )}
            </div>

            <div className="mt-5 space-y-4">
              {pending.length === 0 ? (
                <EmptyState
                  icon={ShieldCheck}
                  title="You are all caught up"
                  text="There are no pending requests right now."
                />
              ) : (
                pending
                  .slice(0, 5)
                  .map((request) => (
                    <RequestRow
                      key={request.id}
                      request={request}
                      busyAction={busy[request.id]}
                      compact
                      {...rowProps}
                    />
                  ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-extrabold text-[#142B45]">Book requests</h2>

            <label className="relative block w-full sm:w-80">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search student, book or request #"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-[#142B45] outline-none transition focus:border-[#D6A84F] focus:bg-white focus:ring-4 focus:ring-[#D6A84F]/15"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter requests">
            {REQUEST_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={filter === item.key}
                onClick={() => setFilter(item.key)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  filter === item.key
                    ? "bg-[#142B45] text-white"
                    : "bg-[#F7F8FA] text-slate-500 hover:bg-slate-100"
                }`}
              >
                {item.label}
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    filter === item.key ? "bg-white/20" : "bg-white text-slate-400"
                  }`}
                >
                  {filterCount(item.key)}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-4">
            {visibleRequests.length === 0 ? (
              <EmptyState
                icon={Inbox}
                title="No requests found"
                text={
                  search
                    ? "Nothing matches your search in this view."
                    : "There are no requests in this view."
                }
              />
            ) : (
              visibleRequests.map((request) => (
                <RequestRow
                  key={request.id}
                  request={request}
                  busyAction={busy[request.id]}
                  {...rowProps}
                />
              ))
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
