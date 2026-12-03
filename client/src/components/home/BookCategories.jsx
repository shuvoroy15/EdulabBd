import React, { useEffect, useRef, useState } from "react";
import {
  Code2,
  BriefcaseBusiness,
  Brain,
  Palette,
  FlaskConical,
  Calculator,
  ArrowUpRight,
} from "lucide-react";

/* Sample counts and topics for the design preview.
   Replace "count" with real numbers from your database. */
const CATEGORIES = [
  {
    name: "Computer Science",
    description: "Programming, software and technology",
    icon: Code2,
    dewey: "000",
    count: 1240,
    topics: ["Algorithms", "AI & ML", "Databases", "Web"],
    wide: true,
    featured: true,
  },
  {
    name: "Business & Management",
    description: "Business, leadership and entrepreneurship",
    icon: BriefcaseBusiness,
    dewey: "650",
    count: 860,
  },
  {
    name: "Psychology",
    description: "Human behavior and mental processes",
    icon: Brain,
    dewey: "150",
    count: 530,
  },
  {
    name: "Arts & Design",
    description: "Creativity, design and visual arts",
    icon: Palette,
    dewey: "700",
    count: 410,
  },
  {
    name: "Science",
    description: "Scientific knowledge and discovery",
    icon: FlaskConical,
    dewey: "500",
    count: 720,
  },
  {
    name: "Mathematics",
    description: "Mathematical concepts and problem solving",
    icon: Calculator,
    dewey: "510",
    count: 640,
    topics: ["Calculus", "Statistics", "Linear Algebra"],
    wide: true,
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
      { threshold: 0.15 }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  return [ref, shown];
}

function CountUp({ to, run, duration = 1600 }) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!run) return undefined;
    if (prefersReducedMotion()) {
      setVal(to);
      return undefined;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      setVal(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, to, duration]);

  return <>{val.toLocaleString("en-US")}</>;
}

function CategoryTile({ category, index, shown, onSelect }) {
  const Icon = category.icon;
  const dark = Boolean(category.featured);

  const onMove = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <button
      type="button"
      onClick={() => onSelect(category)}
      onPointerMove={onMove}
      aria-label={`Browse ${category.name}, ${category.count} books`}
      className={`bc-tile group relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-3xl border p-6 text-left transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-[#142B45]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-7 ${
        category.wide ? "sm:col-span-2" : ""
      } ${
        dark
          ? "border-[#142B45] bg-[#142B45]"
          : "border-gray-100 bg-white hover:border-[#142B45]"
      }`}
      style={{
        animationDelay: `${index * 80}ms`,
        animationPlayState: shown ? "running" : "paused",
      }}
    >
      {/* hover fill */}
      {!dark && (
        <span
          aria-hidden="true"
          className="absolute inset-0 origin-bottom scale-y-0 bg-[#142B45] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-y-100 group-focus-visible:scale-y-100 motion-reduce:transition-none"
        />
      )}

      {/* cursor spotlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), rgba(214,168,79,0.22), transparent 70%)",
        }}
      />

      {/* Dewey class number */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-6 -right-2 select-none font-display text-[7.5rem] font-bold leading-none tracking-tighter transition-colors duration-500 sm:text-[9rem] ${
          dark
            ? "text-white/[0.06]"
            : "text-[#142B45]/[0.05] group-hover:text-white/[0.08]"
        }`}
      >
        {category.dewey}
      </span>

      {/* Top row */}
      <div className="relative flex items-start justify-between">
        <span
          className={`grid h-14 w-14 place-items-center rounded-2xl transition duration-500 group-hover:-rotate-6 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:transform-none ${
            dark
              ? "bg-[#D6A84F] text-[#142B45]"
              : "bg-[#142B45] text-[#D6A84F] group-hover:bg-[#D6A84F] group-hover:text-[#142B45]"
          }`}
        >
          <Icon size={25} />
        </span>

        <span
          className={`grid h-10 w-10 place-items-center rounded-full transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${
            dark
              ? "bg-white/10 text-white"
              : "bg-[#F3F5F8] text-gray-400 group-hover:bg-white/10 group-hover:text-white"
          }`}
        >
          <ArrowUpRight size={18} />
        </span>
      </div>

      {/* Bottom */}
      <div className="relative mt-10">
        <h3
          className={`font-display text-xl font-semibold transition-colors duration-300 sm:text-2xl ${
            dark ? "text-white" : "text-[#142B45] group-hover:text-white"
          }`}
        >
          {category.name}
        </h3>

        <p
          className={`mt-2 max-w-xs text-sm leading-6 transition-colors duration-300 ${
            dark ? "text-white/65" : "text-gray-500 group-hover:text-white/65"
          }`}
        >
          {category.description}
        </p>

        {category.topics && (
          <div className="mt-4 hidden flex-wrap gap-2 sm:flex">
            {category.topics.map((topic) => (
              <span
                key={topic}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors duration-300 ${
                  dark
                    ? "bg-white/10 text-white/80"
                    : "bg-[#F3F5F8] text-gray-500 group-hover:bg-white/10 group-hover:text-white/80"
                }`}
              >
                {topic}
              </span>
            ))}
          </div>
        )}

        <p
          className={`mt-5 flex items-center gap-2 text-xs font-semibold transition-colors duration-300 ${
            dark ? "text-[#D6A84F]" : "text-[#B58A35] group-hover:text-[#D6A84F]"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          <span>
            <CountUp to={category.count} run={shown} /> books
          </span>
        </p>
      </div>
    </button>
  );
}

export default function BookCategories({ categories = CATEGORIES, onSelect }) {
  const [sectionRef, shown] = useReveal();

  const handleSelect = (category) => {
    // Connect this to your backend / routing later.
    if (onSelect) onSelect(category);
    else {
      console.log("Selected category:", category.name);
      scrollToId("collections");
    }
  };

  return (
    <section
      id="categories"
      ref={sectionRef}
      className="bg-[#F7F8FA] px-6 py-20 md:px-10 md:py-28 lg:px-12"
    >
      <style>{`
        @keyframes bc-up { from { opacity: 0; transform: translateY(28px); } to { opacity: 1; transform: none; } }
        .bc-tile { animation: bc-up .7s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) { .bc-tile { animation: none !important; } }
      `}</style>

      <div className="mx-auto max-w-7xl">
        {/* Heading */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#B58A35]">
              Explore By Subject
            </span>

            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#142B45] sm:text-4xl lg:text-5xl">
              Browse by categories.
            </h2>

            <p className="mt-4 text-sm leading-7 text-gray-500 sm:text-base">
              Discover books across different academic subjects and find resources that
              match your interests.
            </p>
          </div>

          <p className="max-w-[16rem] text-xs leading-5 text-gray-400">
            The large number on each shelf is its Dewey Decimal class.
          </p>
        </div>

        {/* Bento grid */}
        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category, i) => (
            <CategoryTile
              key={category.name}
              category={category}
              index={i}
              shown={shown}
              onSelect={handleSelect}
            />
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          Sample book counts for design preview. Actual numbers will come from the library
          database.
        </p>
      </div>
    </section>
  );
}