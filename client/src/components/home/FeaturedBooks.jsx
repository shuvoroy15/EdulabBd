import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Bookmark, Sparkles } from "lucide-react";

/* Sample books for the design preview.
   Replace with real inventory data when the backend is connected. */
const FEATURED = [
  { isbn: "9780465050659", title: "The Design of Everyday Things", author: "Don Norman", category: "Design & Innovation", copies: 3, image: "https://covers.openlibrary.org/b/isbn/9780465050659-L.jpg" },
  { isbn: "9780132350884", title: "Clean Code", author: "Robert C. Martin", category: "Computer Science", copies: 2, image: "https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg" },
  { isbn: "9780374533557", title: "Thinking, Fast and Slow", author: "Daniel Kahneman", category: "Psychology", copies: 0, image: "https://covers.openlibrary.org/b/isbn/9780374533557-L.jpg" },
  { isbn: "9780135957059", title: "The Pragmatic Programmer", author: "David Thomas & Andrew Hunt", category: "Software Engineering", copies: 4, image: "https://covers.openlibrary.org/b/isbn/9780135957059-L.jpg" },
];

const NEW_ARRIVALS = [
  { isbn: "9780735211292", title: "Atomic Habits", author: "James Clear", category: "Personal Development", copies: 5, image: "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg" },
  { isbn: "9781455586691", title: "Deep Work", author: "Cal Newport", category: "Productivity", copies: 2, image: "https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg" },
  { isbn: "9780857197689", title: "The Psychology of Money", author: "Morgan Housel", category: "Finance", copies: 3, image: "https://covers.openlibrary.org/b/isbn/9780857197689-L.jpg" },
  { isbn: "9780307887894", title: "The Lean Startup", author: "Eric Ries", category: "Business & Management", copies: 1, image: "https://covers.openlibrary.org/b/isbn/9780307887894-L.jpg" },
];

const TABS = [
  {
    id: "featured",
    label: "Handpicked",
    eyebrow: "Handpicked for you",
    title: "Find something remarkable.",
    text: "Explore selected books that inspire curiosity, creativity, and lifelong learning.",
  },
  {
    id: "new",
    label: "New arrivals",
    eyebrow: "Fresh from the library",
    title: "New arrivals.",
    text: "Take a look at some of the latest additions to our collection.",
  },
];

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - 72;
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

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
      { threshold: 0.12 }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  return [ref, shown];
}

function BookCard({ book, index, isNew, shown, onRequestBook }) {
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const tiltRef = useRef(null);

  const available = book.copies > 0;

  const onMove = (e) => {
    if (e.pointerType !== "mouse" || prefersReducedMotion() || !tiltRef.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    tiltRef.current.style.transform = `perspective(800px) rotateY(${x * 14}deg) rotateX(${
      -y * 14
    }deg) translateY(-6px) scale(1.04)`;
  };

  const onLeave = () => {
    if (tiltRef.current) tiltRef.current.style.transform = "";
  };

  return (
    <article
      className="fc-card group flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-[#142B45]/10 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{
        animationDelay: `${index * 80}ms`,
        animationPlayState: shown ? "running" : "paused",
      }}
    >
      {/* Cover */}
      <div
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="relative flex h-64 items-center justify-center overflow-hidden bg-gradient-to-b from-[#EEF1F6] to-[#E1E6EE] p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 bottom-4 h-8 rounded-[50%] bg-[#142B45]/15 blur-xl"
        />

        {isNew && (
          <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-[#142B45] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#D6A84F]">
            <Sparkles size={11} />
            New
          </span>
        )}

        <button
          type="button"
          aria-label={saved ? `Remove ${book.title} from saved` : `Save ${book.title}`}
          aria-pressed={saved}
          onClick={() => setSaved((s) => !s)}
          className={`absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full border backdrop-blur transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] ${
            saved
              ? "border-[#D6A84F] bg-[#D6A84F] text-[#142B45]"
              : "border-white/70 bg-white/70 text-[#142B45]/60 opacity-100 hover:bg-white hover:text-[#142B45] lg:opacity-0 lg:group-hover:opacity-100"
          }`}
        >
          <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
        </button>

        <div
          ref={tiltRef}
          className="relative h-full transition-transform duration-300 ease-out will-change-transform"
        >
          {failed ? (
            <div className="grid h-full w-40 place-items-center rounded-md bg-[#142B45] p-4 text-center shadow-[0_18px_30px_-12px_rgba(20,43,69,0.5)]">
              <div>
                <BookOpen size={32} className="mx-auto text-[#D6A84F]" />
                <p className="mt-3 line-clamp-3 text-xs font-semibold text-white/90">
                  {book.title}
                </p>
              </div>
            </div>
          ) : (
            <img
              src={book.image}
              alt={`${book.title} book cover`}
              loading="lazy"
              decoding="async"
              onError={() => setFailed(true)}
              className="h-full max-w-full rounded-[3px] object-contain shadow-[0_18px_30px_-12px_rgba(20,43,69,0.5)]"
            />
          )}
        </div>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col p-5">
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#B58A35]">
          {book.category}
        </span>

        <h3 className="mt-3 line-clamp-2 min-h-12 font-display text-lg font-semibold leading-6 text-[#142B45]">
          {book.title}
        </h3>

        <p className="mt-2 text-sm text-gray-500">By {book.author}</p>

        <button
          type="button"
          onClick={() => onRequestBook?.(book)}
          aria-label={`Request ${book.title}`}
          className="group/btn mt-4 inline-flex w-full items-center justify-between rounded-xl bg-[#142B45] px-4 py-3 text-sm font-semibold text-white transition duration-300 hover:bg-[#1d3a58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]"
        >
          {available ? "Request this book" : "Request (on loan)"}
          <ArrowRight
            size={16}
            className="text-[#D6A84F] transition-transform duration-300 group-hover/btn:translate-x-1"
          />
        </button>

        <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
          <span
            className={`inline-flex items-center gap-2 text-xs font-semibold ${
              available ? "text-emerald-700" : "text-amber-700"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${available ? "bg-emerald-500" : "bg-amber-500"}`}
            />
            {available ? "Available" : "On loan"}
          </span>

          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#F3F5F8] text-[#142B45] transition duration-300 group-hover:bg-[#142B45] group-hover:text-[#D6A84F]">
            <ArrowRight
              size={15}
              className="transition-transform duration-300 group-hover:translate-x-0.5"
            />
          </span>
        </div>
      </div>
    </article>
  );
}

export default function FeaturedBooks({
  featured = FEATURED,
  newArrivals = NEW_ARRIVALS,
  onRequestBook,
}) {
  const [tab, setTab] = useState("featured");
  const [sectionRef, shown] = useReveal();

  const tabIndex = TABS.findIndex((t) => t.id === tab);
  const current = TABS[tabIndex];
  const books = tab === "featured" ? featured : newArrivals;

  const onTabKey = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setTab(TABS[(tabIndex + 1) % TABS.length].id);
    }
  };

  return (
    <section
      id="collections"
      ref={sectionRef}
      className="bg-white px-6 py-20 md:px-10 md:py-28 lg:px-12"
    >
      <style>{`
        @keyframes fc-up { from { opacity: 0; transform: translateY(28px); } to { opacity: 1; transform: none; } }
        @keyframes fc-swap { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        .fc-card { animation: fc-up .7s cubic-bezier(.22,1,.36,1) both; }
        .fc-swap { animation: fc-swap .5s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) { .fc-card, .fc-swap { animation: none !important; } }
      `}</style>

      <div className="mx-auto max-w-7xl">
        {/* Heading + tabs */}
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-end">
          <div key={tab} className="fc-swap max-w-xl sm:min-h-[8.5rem]">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#B58A35]">
              {current.eyebrow}
            </span>

            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#142B45] sm:text-4xl lg:text-5xl">
              {current.title}
            </h2>

            <p className="mt-3 text-sm leading-7 text-gray-500 sm:text-base">{current.text}</p>
          </div>

          {/* Sliding tab switch */}
          <div
            role="tablist"
            aria-label="Book collections"
            onKeyDown={onTabKey}
            className="relative grid w-full grid-cols-2 rounded-full bg-[#EDEFF3] p-1 sm:w-auto sm:min-w-[22rem]"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#142B45] shadow-md shadow-[#142B45]/25 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{ transform: `translateX(${tabIndex * 100}%)` }}
            />
            {TABS.map((t) => {
              const isOn = t.id === tab;
              const count = (t.id === "featured" ? featured : newArrivals).length;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`fc-tab-${t.id}`}
                  aria-selected={isOn}
                  aria-controls="fc-panel"
                  tabIndex={isOn ? 0 : -1}
                  onClick={() => setTab(t.id)}
                  className={`relative z-10 flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] ${
                    isOn ? "text-white" : "text-gray-500 hover:text-[#142B45]"
                  }`}
                >
                  {t.label}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors duration-300 ${
                      isOn ? "bg-[#D6A84F] text-[#142B45]" : "bg-white text-gray-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Books grid */}
        <div
          key={`grid-${tab}`}
          id="fc-panel"
          role="tabpanel"
          aria-labelledby={`fc-tab-${tab}`}
          className="mt-12 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4"
        >
          {books.map((book, i) => (
            <BookCard
              key={book.title}
              book={book}
              index={i}
              isNew={tab === "new"}
              shown={shown}
              onRequestBook={onRequestBook}
            />
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={() => scrollToId("categories")}
            className="group inline-flex items-center gap-2 rounded-full border border-[#142B45]/15 px-7 py-3.5 text-sm font-semibold text-[#142B45] transition duration-300 hover:border-[#142B45] hover:bg-[#142B45] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]"
          >
            Explore all categories
            <ArrowRight
              size={16}
              className="transition-transform duration-300 group-hover:translate-x-1"
            />
          </button>

          <p className="text-center text-xs text-gray-400">
            Sample books for design preview. Actual library inventory will be connected later.
          </p>
        </div>
      </div>
    </section>
  );
}