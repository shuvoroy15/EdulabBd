import React, { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

/* Sample titles for the design preview.
   Replace with real inventory data from your backend when it is connected. */
const BOOKS = [
  { spine: "Everyday Things", isbn: "9780465050659", title: "The Design of Everyday Things", author: "Don Norman", subject: "Design & Innovation", callNo: "745.2 NOR", shelf: "D-07", copies: 3, bg: "#F2C94C", fg: "#1d2433", h: 76, w: 1.1 },
  { spine: "Clean Code", isbn: "9780132350884", title: "Clean Code", author: "Robert C. Martin", subject: "Computer Science", callNo: "005.1 MAR", shelf: "B-14", copies: 2, bg: "#1F6FA8", fg: "#ffffff", h: 92, w: 1.3 },
  { spine: "Thinking, Fast & Slow", isbn: "9780374533557", title: "Thinking, Fast and Slow", author: "Daniel Kahneman", subject: "Psychology", callNo: "153.4 KAH", shelf: "C-03", copies: 1, bg: "#F1ECE0", fg: "#1d2433", h: 84, w: 1.2 },
  { spine: "The Pragmatic Programmer", isbn: "9780135957059", title: "The Pragmatic Programmer", author: "David Thomas & Andrew Hunt", subject: "Software Engineering", callNo: "005.1 THO", shelf: "B-15", copies: 4, bg: "#2C3138", fg: "#D6A84F", h: 68, w: 1.05 },
  { spine: "Atomic Habits", isbn: "9780735211292", title: "Atomic Habits", author: "James Clear", subject: "Personal Development", callNo: "158.1 CLE", shelf: "E-02", copies: 5, bg: "#2E8B7A", fg: "#ffffff", h: 88, w: 1.15 },
  { spine: "Deep Work", isbn: "9781455586691", title: "Deep Work", author: "Cal Newport", subject: "Productivity", callNo: "650.1 NEW", shelf: "E-09", copies: 2, bg: "#E9A23B", fg: "#1d2433", h: 72, w: 1.0 },
  { spine: "Psychology of Money", isbn: "9780857197689", title: "The Psychology of Money", author: "Morgan Housel", subject: "Finance", callNo: "332.0 HOU", shelf: "F-11", copies: 3, bg: "#9DB8A0", fg: "#1d2433", h: 80, w: 1.1 },
];

/* Replace with real numbers from your database. */
const DEFAULT_STATS = [
  { value: 12000, suffix: "+", label: "Books and resources" },
  { value: 48, suffix: "", label: "Subjects" },
  { value: 5000, suffix: "+", label: "Active students" },
];

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function scrollToId(id, fallback) {
  const el =
    document.getElementById(id) || (fallback && document.getElementById(fallback));
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - 72;
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function CountUp({ to, suffix = "", duration = 1800 }) {
  const ref = useRef(null);
  const [val, setVal] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    if (prefersReducedMotion()) {
      setVal(to);
      return undefined;
    }

    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now) => {
          const t = Math.min((now - start) / duration, 1);
          setVal(Math.round(to * (1 - Math.pow(1 - t, 3))));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    io.observe(el);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to, duration]);

  return (
    <span ref={ref}>
      {val.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}

export default function HeroBanner({ stats = DEFAULT_STATS, onRequest }) {
  const sectionRef = useRef(null);
  const frame = useRef(0);
  const [active, setActive] = useState(1);
  const [paused, setPaused] = useState(false);

  const book = BOOKS[active];

  /* Cycle through the shelf until the visitor interacts with it */
  useEffect(() => {
    if (paused || prefersReducedMotion()) return undefined;
    const id = setInterval(() => setActive((a) => (a + 1) % BOOKS.length), 3800);
    return () => clearInterval(id);
  }, [paused]);

  /* Cursor spotlight + gentle parallax (mouse only, no re-renders) */
  const onPointerMove = (e) => {
    if (e.pointerType !== "mouse") return;
    const el = sectionRef.current;
    if (!el) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const x = (clientX - r.left) / r.width;
      const y = (clientY - r.top) / r.height;
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      el.style.setProperty("--px", (x * 2 - 1).toFixed(3));
      el.style.setProperty("--py", (y * 2 - 1).toFixed(3));
    });
  };

  const onPointerLeave = () => {
    const el = sectionRef.current;
    if (!el) return;
    el.style.setProperty("--px", "0");
    el.style.setProperty("--py", "0");
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const requestBook = () => {
    if (onRequest) onRequest(book);
    else scrollToId("collections");
  };

  return (
    <section
      id="top"
      ref={sectionRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative isolate flex min-h-[100svh] items-center overflow-hidden bg-[#142B45]"
    >
      <style>{`
        @keyframes hb-line { from { transform: translateY(105%); } to { transform: none; } }
        @keyframes hb-up { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
        @keyframes hb-rise { from { opacity: 0; transform: translateY(64px); } to { opacity: 1; transform: none; } }
        @keyframes hb-swap { from { opacity: 0; transform: translateY(10px) scale(.98); } to { opacity: 1; transform: none; } }
        @keyframes hb-drift { 0%,100% { transform: translate3d(0,0,0); } 50% { transform: translate3d(-34px,22px,0); } }
        @keyframes hb-shimmer { from { background-position: 100% 0; } to { background-position: 0% 0; } }

        .hb-line { animation: hb-line .95s cubic-bezier(.22,1,.36,1) both; }
        .hb-up { animation: hb-up .8s cubic-bezier(.22,1,.36,1) both; }
        .hb-rise { animation: hb-rise .9s cubic-bezier(.22,1,.36,1) both; }
        .hb-swap { animation: hb-swap .45s cubic-bezier(.22,1,.36,1) both; }
        .hb-drift { animation: hb-drift 14s ease-in-out infinite; }
        .hb-gold {
          background-image: linear-gradient(100deg,#D6A84F 0%,#D6A84F 42%,#FBE7B0 50%,#D6A84F 58%,#D6A84F 100%);
          background-size: 250% 100%;
          background-position: 100% 0;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: hb-line .95s cubic-bezier(.22,1,.36,1) .3s both, hb-shimmer 2.2s ease-in-out 1.4s 1 both;
        }
        @media (prefers-reduced-motion: reduce) {
          .hb-line, .hb-up, .hb-rise, .hb-swap, .hb-drift, .hb-gold { animation: none !important; }
        }
      `}</style>

      {/* Background */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-[#142B45] via-[#142B45] to-[#1d3a58]" />
      <div
        className="absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          WebkitMaskImage:
            "radial-gradient(ellipse at 30% 40%, #000 15%, transparent 70%)",
          maskImage: "radial-gradient(ellipse at 30% 40%, #000 15%, transparent 70%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 -z-10 hidden md:block"
        style={{
          background:
            "radial-gradient(560px circle at var(--mx, 70%) var(--my, 30%), rgba(214,168,79,0.14), transparent 60%)",
        }}
      />
      <div className="absolute -right-32 top-10 -z-10 h-96 w-96 rounded-full bg-[#D6A84F]/10 blur-3xl" />
      <div className="absolute -bottom-40 -left-20 -z-10 h-96 w-96 rounded-full bg-blue-400/10 blur-3xl" />

      {/* Content */}
      <div className="relative mx-auto w-full max-w-7xl px-6 pb-16 pt-32 md:px-10 lg:px-12 lg:pt-36">
        <div className="grid items-center gap-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 xl:gap-16">
          {/* Left: copy */}
          <div>
            <div
              className="hb-up mb-7 inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm text-white/80 backdrop-blur-sm"
              style={{ animationDelay: "50ms" }}
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D6A84F] opacity-60 motion-reduce:hidden" />
                <span className="relative h-2 w-2 rounded-full bg-[#D6A84F]" />
              </span>
              Your University Library, Reimagined
            </div>

            <h1 className="font-display text-[2.6rem] font-semibold leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-[4.1rem] xl:text-7xl">
              <span className="block overflow-hidden pb-[0.12em]">
                <span
                  className="hb-line block"
                  style={{ animationDelay: "150ms" }}
                >
                  A world of ideas.
                </span>
              </span>
              <span className="block overflow-hidden pb-[0.14em]">
                <span className="hb-gold block">Within your reach.</span>
              </span>
            </h1>

            <p
              className="hb-up mt-6 max-w-xl text-base leading-8 text-white/70 sm:text-lg"
              style={{ animationDelay: "550ms" }}
            >
              Browse the university collection, request any title in a few taps,
              and follow each loan from your student account.
            </p>

            <div
              className="hb-up mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
              style={{ animationDelay: "700ms" }}
            >
              <button
                type="button"
                onClick={() => scrollToId("collections")}
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#D6A84F] px-7 py-4 text-sm font-bold text-[#142B45] shadow-[0_14px_34px_-10px_rgba(214,168,79,0.7)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#e5bd70] hover:shadow-[0_20px_40px_-10px_rgba(214,168,79,0.85)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                Browse the collection
                <ArrowRight
                  size={17}
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </button>

              <button
                type="button"
                onClick={() => scrollToId("how-it-works")}
                className="inline-flex items-center justify-center rounded-full border border-white/25 px-7 py-4 text-sm font-semibold text-white transition duration-300 hover:border-white/50 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]/70"
              >
                See how it works
              </button>
            </div>
          </div>

          {/* Right: interactive shelf */}
          <div
            className="relative mx-auto w-full max-w-[560px] sm:mb-12 lg:max-w-none"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div
              className="relative rounded-[28px] border border-white/10 bg-gradient-to-b from-white/[0.08] to-white/[0.02] p-5 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.65)] backdrop-blur-sm transition-transform duration-300 ease-out will-change-transform sm:p-7"
              style={{
                transform:
                  "perspective(1400px) rotateY(calc(var(--px, 0) * 4deg)) rotateX(calc(var(--py, 0) * -3deg))",
              }}
            >
              <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

              <ul
                className="relative flex h-[300px] items-end gap-1.5 sm:h-[380px] sm:gap-2 lg:h-[440px]"
                aria-label="Featured books"
              >
                {BOOKS.map((b, i) => {
                  const isActive = i === active;
                  return (
                    <li
                      key={b.title}
                      className="hb-rise min-w-0"
                      style={{
                        flex: b.w,
                        height: `${b.h}%`,
                        animationDelay: `${650 + i * 90}ms`,
                      }}
                    >
                      <button
                        type="button"
                        aria-label={`Preview ${b.title}`}
                        aria-pressed={isActive}
                        onMouseEnter={() => setActive(i)}
                        onFocus={() => setActive(i)}
                        onClick={() => {
                          setActive(i);
                          setPaused(true);
                        }}
                        className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-t-[4px] rounded-b-[1px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] motion-reduce:transition-none ${
                          isActive
                            ? "-translate-y-4 shadow-[0_22px_34px_-12px_rgba(214,168,79,0.65)]"
                            : "translate-y-0 shadow-[0_10px_18px_-10px_rgba(0,0,0,0.6)] hover:-translate-y-1.5"
                        }`}
                        style={{ backgroundColor: b.bg, color: b.fg }}
                      >
                        {/* cylindrical shading */}
                        <span
                          aria-hidden="true"
                          className="absolute inset-0"
                          style={{
                            backgroundImage:
                              "linear-gradient(90deg, rgba(0,0,0,.30), rgba(255,255,255,.14) 20%, rgba(0,0,0,0) 48%, rgba(0,0,0,.24))",
                          }}
                        />
                        {/* spine bands */}
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 top-[8%] h-[2px] bg-black/20"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-[8%] h-[2px] bg-black/20"
                        />
                        <span
                          className="relative max-h-[78%] overflow-hidden text-ellipsis whitespace-nowrap text-[10px] font-bold tracking-wide sm:text-xs lg:text-sm"
                          style={{
                            writingMode: "vertical-rl",
                            transform: "rotate(180deg)",
                          }}
                        >
                          {b.spine}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {/* shelf plank */}
              <div className="relative -mx-5 h-3.5 rounded-sm bg-gradient-to-b from-[#E3BC6A] to-[#8F6D2E] shadow-[0_16px_26px_-8px_rgba(0,0,0,0.65)] sm:-mx-7" />
            </div>

            {/* Loan slip */}
            <div
              className="mt-5 transition-transform duration-300 ease-out will-change-transform sm:absolute sm:-bottom-10 sm:-left-6 sm:mt-0 sm:w-[19rem]"
              style={{
                transform:
                  "translate3d(calc(var(--px, 0) * -12px), calc(var(--py, 0) * -10px), 0)",
              }}
            >
              <div
                key={active}
                className="hb-swap rounded-2xl bg-white p-5 text-[#142B45] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)]"
                aria-live="polite"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />
                      <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    {book.copies} {book.copies === 1 ? "copy" : "copies"} available
                  </span>
                  <span className="truncate text-xs text-gray-400">
                    {book.subject}
                  </span>
                </div>

                <h3 className="mt-3 font-display text-lg font-bold leading-snug">
                  {book.title}
                </h3>
                <p className="mt-1 text-sm text-gray-500">{book.author}</p>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-dashed border-gray-200 pt-4 text-xs">
                  <div>
                    <dt className="text-gray-400">Shelf</dt>
                    <dd className="mt-0.5 font-semibold">{book.shelf}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">Call no.</dt>
                    <dd className="mt-0.5 font-semibold">{book.callNo}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-400">Loan</dt>
                    <dd className="mt-0.5 font-semibold">14 days</dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={requestBook}
                  className="group mt-4 inline-flex w-full items-center justify-between rounded-xl bg-[#142B45] px-4 py-3 text-sm font-semibold text-white transition duration-300 hover:bg-[#1d3a58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]"
                >
                  Request this book
                  <ArrowRight
                    size={16}
                    className="text-[#D6A84F] transition-transform duration-300 group-hover:translate-x-1"
                  />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div
          className="hb-up mt-16 grid grid-cols-3 gap-4 border-t border-white/10 pt-7 sm:mt-20 lg:mt-24 lg:max-w-xl"
          style={{ animationDelay: "1100ms" }}
        >
          {stats.map((s) => (
            <div key={s.label}>
              <p className="font-display text-2xl font-semibold text-white sm:text-3xl">
                <CountUp to={s.value} suffix={s.suffix} />
              </p>
              <p className="mt-1 text-xs text-white/55 sm:text-sm">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}