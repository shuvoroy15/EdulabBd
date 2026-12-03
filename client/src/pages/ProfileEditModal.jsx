import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import api from "../services/api";

const getProfileFields = (user) => ({
  fullName: user?.fullName || "",
  studentId: user?.studentId || "",
  semester: user?.semester || "",
  phone: user?.phone || "",
});

export default function ProfileEditModal({ user, onClose, onUpdated }) {
  const [form, setForm] = useState(() => getProfileFields(user));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.__lenis?.stop();

    const onKeyDown = (event) => {
      if (event.key === "Escape" && !loading) {
        onClose();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const items = dialogRef.current.querySelectorAll(
          'button:not([disabled]), input:not([disabled])'
        );
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    dialogRef.current?.querySelector("input")?.focus();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.__lenis?.start();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [loading, onClose]);

  const updateField = (event) => {
    setForm((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setError("");

    try {
      setLoading(true);
      const response = await api.patch("/auth/profile", form);
      onUpdated(response.user);
    } catch (requestError) {
      setError(requestError.message || "Unable to update your profile.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-[#142B45] outline-none transition focus:border-[#D6A84F] focus:bg-white focus:ring-4 focus:ring-[#D6A84F]/15";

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
        aria-labelledby="profile-edit-title"
        className="max-h-[94dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="profile-edit-title"
              className="font-display text-2xl font-bold text-[#142B45]"
            >
              Edit your profile
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Update your student details. Your email address cannot be changed here.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close profile editor"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={saveProfile} className="mt-6 space-y-4">
          {[
            ["fullName", "Full name", true, 150],
            ["studentId", "Student ID", false, 80],
            ["semester", "Semester", false, 40],
            ["phone", "Phone number", false, 30],
          ].map(([name, label, required, maxLength]) => (
            <label key={name} className="block text-sm font-semibold text-slate-700">
              {label}
              <input
                name={name}
                type={name === "phone" ? "tel" : "text"}
                value={form[name]}
                onChange={updateField}
                required={required}
                maxLength={maxLength}
                className={`${inputClass} mt-2`}
                autoComplete={name === "fullName" ? "name" : "off"}
              />
            </label>
          ))}

          {error && (
            <p className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700" role="alert">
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
              disabled={loading}
              className="rounded-xl bg-[#142B45] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d3b5d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
