import React, { useEffect, useRef, useState } from "react";
import { Search, Clock3, ShieldCheck, Laptop, Check } from "lucide-react";

const BENEFITS = [
  {
    id: "discover",
    icon: Search,
    title: "Easy book discovery",
    description:
      "Find books and learning resources with a simple, organized search by title, author or subject.",
  },
  {
    id: "time",
    icon: Clock3,
    title: "Save valuable time",
    description:
      "Request a book in a few taps and follow its status without queuing at the desk.",
  },
  {
    id: "secure",
    icon: ShieldCheck,
    title: "Secure and reliable",
    description:
      "Your student account and loan history stay private behind a verified university login.",
  },
  {
    id: "devices",
    icon: Laptop,
    title: "Built for every student",
    description:
      "Designed around university coursework and responsive on desktop, tablet and mobile.",
  },
];

const AUTOPLAY_MS = 5500;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useReveal() {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion() || !ref.current) {
      setShown(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  return [ref, shown];
}

/* ---------- Illustrated previews (sample content) ---------- */

function DiscoverPreview() {
  const rows = [
    { t: "Clean Code", m: "Robert C. Martin", ok: true },
    { t: "The Clean Coder", m: "Robert C. Martin", ok: true },
    { t: "Clean Architecture", m: "Robert C. Martin", ok: false },
  ];
  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl shadow-black/30">
      <div className="flex items-center gap-3 rounded-xl border border-gray-200 px-3 py-3">
        <Search size={18} className="shrink-0 text-[#D6A84F]" />
        <span
          className="ad-type inline-block overflow-hidden whitespace-nowrap text-sm font-medium text-[#142B45]"
          style={{ width: "10ch" }}
        >
          Clean Code
        </span>
      </div>
      <ul className="mt-3 space-y-2">
        {rows.map((r, i) => (
          <li
            key={r.t}
            className="ad-in flex items-center justify-between rounded-xl bg-[#F7F8FA] px-3 py-3"
            style={{ animationDelay: `${1100 + i * 150}ms` }}
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-[#142B45]">{r.t}</span>
              <span className="block truncate text-xs text-gray-400">{r.m}</span>
            </span>
            <span
              className={`ml-3 flex shrink-0 items-center gap-1.5 text-xs font-semibold ${
                r.ok ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${r.ok ? "bg-emerald-500" : "bg-amber-500"}`} />
              {r.ok ? "Available" : "On loan"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TimePreview() {
  const steps = [
    { t: "Request submitted", s: "From your student account" },
    { t: "Approved by the librarian", s: "No need to visit the desk" },
    { t: "Ready for pickup", s: "14-day loan starts at pickup", gold: true },
  ];
  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl shadow-black/30">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-gray-400">Book request</p>
      <ol className="mt-5">
        {steps.map((s, i) => (
          <li key={s.t} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 && (
              <span
                className="ad-grow absolute left-[15px] top-8 h-[calc(100%-2rem)] w-[2px] origin-top bg-[#D6A84F]/60"
                style={{ animationDelay: `${500 + i * 600}ms` }}
              />
            )}
            <span
              className={`ad-pop relative grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                s.gold ? "bg-[#D6A84F] text-[#142B45]" : "bg-[#142B45] text-[#D6A84F]"
              }`}
              style={{ animationDelay: `${300 + i * 600}ms` }}
            >
              <Check size={16} strokeWidth={3} />
            </span>
            <span
              className="ad-in"
              style={{ animationDelay: `${350 + i * 600}ms` }}
            >
              <span className="block text-sm font-semibold text-[#142B45]">{s.t}</span>
              <span className="block text-xs text-gray-400">{s.s}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SecurePreview() {
  const checks = ["Verified university login", "Private loan history", "Protected account access"];
  return (
    <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white p-6 shadow-2xl shadow-black/30">
      <ShieldCheck
        aria-hidden="true"
        size={150}
        strokeWidth={1}
        className="absolute -bottom-6 -right-6 text-[#142B45]/[0.05]"
      />
      <div className="relative flex items-center gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-[#142B45] font-display text-lg font-bold text-[#D6A84F]">
          S
        </span>
        <div>
          <p className="text-sm font-bold text-[#142B45]">Student account</p>
          <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <Check size={12} strokeWidth={3} />
            Verified
          </span>
        </div>
      </div>
      <ul className="relative mt-6 space-y-3">
        {checks.map((c, i) => (
          <li
            key={c}
            className="ad-in flex items-center gap-3 rounded-xl bg-[#F7F8FA] px-4 py-3 text-sm font-medium text-[#142B45]"
            style={{ animationDelay: `${300 + i * 250}ms` }}
          >
            <span
              className="ad-pop grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white"
              style={{ animationDelay: `${450 + i * 250}ms` }}
            >
              <Check size={12} strokeWidth={3} />
            </span>
            {c}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DevicesPreview() {
  return (
    <div className="relative w-full max-w-md">
      {/* desktop */}
      <div className="ad-in rounded-2xl bg-white p-3 shadow-2xl shadow-black/30">
        <div className="flex items-center gap-1.5 px-1 pb-3">
          <span className="h-2 w-2 rounded-full bg-red-300" />
          <span className="h-2 w-2 rounded-full bg-amber-300" />
          <span className="h-2 w-2 rounded-full bg-emerald-300" />
        </div>
        <div className="rounded-lg bg-[#F7F8FA] p-3">
          <div className="h-2.5 w-1/3 rounded-full bg-[#142B45]/70" />
          <div className="mt-2 h-2 w-1/2 rounded-full bg-gray-300" />
          <div className="mt-4 grid grid-cols-4 gap-2">
            {["#F2C94C", "#1F6FA8", "#F1ECE0", "#2C3138"].map((c) => (
              <span key={c} className="aspect-[3/4] rounded-[3px]" style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
      </div>
      {/* phone */}
      <div
        className="ad-in absolute -bottom-6 right-2 w-[34%] rounded-[1.4rem] border-[3px] border-[#142B45] bg-white p-2 shadow-2xl shadow-black/40 sm:-right-4"
        style={{ animationDelay: "350ms" }}
      >
        <div className="mx-auto h-1 w-8 rounded-full bg-gray-200" />
        <div className="mt-3 h-2 w-2/3 rounded-full bg-[#142B45]/70" />
        <div className="mt-3 space-y-2">
          {["#2E8B7A", "#E9A23B", "#9DB8A0"].map((c) => (
            <div key={c} className="flex items-center gap-2">
              <span className="h-7 w-5 shrink-0 rounded-[2px]" style={{ backgroundColor: c }} />
              <span className="h-1.5 flex-1 rounded-full bg-gray-200" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const PREVIEWS = {
  discover: DiscoverPreview,
  time: TimePreview,
  secure: SecurePreview,
  devices: DevicesPreview,
};

export default function WhyChooseUs() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sectionRef, shown] = useReveal();

  const next = () => setActive((a) => (a + 1) % BENEFITS.length);
  const Preview = PREVIEWS[BENEFITS[active].id];

  const reveal = (delay) => ({
    className: `transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
      shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
    }`,
    style: { transitionDelay: `${delay}ms` },
  });

  return (
    <section
      id="about"
      ref={sectionRef}
      className="relative overflow-hidden bg-[#142B45] px-6 py-24 md:px-10 md:py-28 lg:px-12"
    >
      <style>{`
        @keyframes ad-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes ad-pop { from { opacity: 0; transform: scale(.4); } to { opacity: 1; transform: none; } }
        @keyframes ad-grow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
        @keyframes ad-type { from { width: 0; } to { width: 10ch; } }
        @keyframes ad-progress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes ad-panel { from { opacity: 0; transform: translateY(12px) scale(.98); } to { opacity: 1; transform: none; } }
        .ad-in { animation: ad-in .6s cubic-bezier(.22,1,.36,1) both; }
        .ad-pop { animation: ad-pop .45s cubic-bezier(.34,1.56,.64,1) both; }
        .ad-grow { animation: ad-grow .5s ease-out both; }
        .ad-type { animation: ad-type .9s steps(10) .2s both; }
        .ad-panel { animation: ad-panel .5s cubic-bezier(.22,1,.36,1) both; }
        .ad-bar { transform-origin: left; animation: ad-progress ${AUTOPLAY_MS}ms linear both; }
        @media (prefers-reduced-motion: reduce) {
          .ad-in, .ad-pop, .ad-grow, .ad-type, .ad-panel, .ad-bar { animation: none !important; }
        }
      `}</style>

      {/* Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          WebkitMaskImage: "radial-gradient(ellipse at 70% 50%, #000 10%, transparent 70%)",
          maskImage: "radial-gradient(ellipse at 70% 50%, #000 10%, transparent 70%)",
        }}
      />
      <div className="absolute -right-32 top-0 h-80 w-80 rounded-full bg-[#D6A84F]/10 blur-3xl" />
      <div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-blue-400/10 blur-3xl" />

      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1fr_1fr] lg:gap-16">
        {/* Left */}
        <div>
          <span
            className={`inline-block text-xs font-bold uppercase tracking-[0.2em] text-[#D6A84F] ${reveal(0).className}`}
            style={reveal(0).style}
          >
            The EDULAB Advantage
          </span>

          <h2
            className={`mt-4 font-display text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl ${reveal(100).className}`}
            style={reveal(100).style}
          >
            A smarter way to
            <span className="block text-[#D6A84F]">discover knowledge.</span>
          </h2>

          <p
            className={`mt-5 max-w-xl text-sm leading-8 text-white/65 sm:text-base ${reveal(200).className}`}
            style={reveal(200).style}
          >
            EDULAB brings the essential library experience into one platform, so students can
            find resources quickly and stay focused on learning.
          </p>

          <div
            role="tablist"
            aria-orientation="vertical"
            aria-label="EDULAB benefits"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className={`mt-10 space-y-2 ${reveal(320).className}`}
            style={reveal(320).style}
          >
            {BENEFITS.map((b, i) => {
              const Icon = b.icon;
              const isOn = i === active;
              return (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  id={`ad-tab-${b.id}`}
                  aria-selected={isOn}
                  aria-controls="ad-panel"
                  onClick={() => setActive(i)}
                  className={`relative block w-full overflow-hidden rounded-2xl border p-4 text-left transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] sm:p-5 ${
                    isOn
                      ? "border-white/15 bg-white/[0.07]"
                      : "border-transparent hover:bg-white/[0.04]"
                  }`}
                >
                  <span className="flex items-center gap-4">
                    <span
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-colors duration-300 ${
                        isOn
                          ? "border-[#D6A84F] bg-[#D6A84F] text-[#142B45]"
                          : "border-[#D6A84F]/30 bg-[#D6A84F]/10 text-[#D6A84F]"
                      }`}
                    >
                      <Icon size={21} />
                    </span>
                    <span
                      className={`text-base font-semibold transition-colors duration-300 ${
                        isOn ? "text-white" : "text-white/70"
                      }`}
                    >
                      {b.title}
                    </span>
                  </span>

                  <span
                    className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isOn ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <span className="overflow-hidden">
                      <span className="block pb-1 pl-[3.75rem] pt-3 text-sm leading-7 text-white/60">
                        {b.description}
                      </span>
                    </span>
                  </span>

                  {isOn && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
                      <span
                        key={`bar-${active}`}
                        className="ad-bar block h-full bg-[#D6A84F]"
                        style={{
                          animationPlayState: paused || !shown ? "paused" : "running",
                        }}
                        onAnimationEnd={next}
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: illustrated preview */}
        <div
          id="ad-panel"
          role="tabpanel"
          aria-labelledby={`ad-tab-${BENEFITS[active].id}`}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className={reveal(450).className}
          style={reveal(450).style}
        >
          <div className="relative grid min-h-[380px] place-items-center overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.08] to-white/[0.02] p-6 sm:min-h-[440px] sm:p-10">
            <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D6A84F]/10 blur-3xl" />

            <div key={active} className="ad-panel relative flex w-full justify-center" aria-hidden="true">
              <Preview />
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-white/35">
            Illustrative preview. Final screens will match the live system.
          </p>
        </div>
      </div>
    </section>
  );
}