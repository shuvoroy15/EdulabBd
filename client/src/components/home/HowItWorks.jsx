import React, { useEffect, useRef, useState } from "react";
import { UserPlus, Search, ClipboardList, BookOpenCheck } from "lucide-react";

const STEPS = [
  {
    number: "01",
    icon: UserPlus,
    title: "Create your account",
    description: "Register as a student and access your personal library account.",
  },
  {
    number: "02",
    icon: Search,
    title: "Discover books",
    description: "Search for books by title, author, or academic subject.",
  },
  {
    number: "03",
    icon: ClipboardList,
    title: "Request a book",
    description: "Submit a book request and follow its status through your account.",
  },
  {
    number: "04",
    icon: BookOpenCheck,
    title: "Start learning",
    description: "Collect your approved book and make the most of your learning journey.",
  },
];

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function HowItWorks() {
  const sectionRef = useRef(null);
  const gridRef = useRef(null);
  const [litCount, setLitCount] = useState(0);
  const [shown, setShown] = useState(false);

  const n = STEPS.length;

  /* Heading reveal */
  useEffect(() => {
    if (prefersReducedMotion() || !sectionRef.current) {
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
    io.observe(sectionRef.current);
    return () => io.disconnect();
  }, []);

  /* Scroll-linked progress: sets --p (0 to 1) without re-rendering every frame */
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;

    if (prefersReducedMotion()) {
      grid.style.setProperty("--p", "1");
      setLitCount(n);
      return undefined;
    }

    let raf = 0;
    let last = -1;

    const update = () => {
      const rect = grid.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(Math.max((vh * 0.7 - rect.top) / rect.height, 0), 1);
      grid.style.setProperty("--p", p.toFixed(3));

      let count = 0;
      STEPS.forEach((_, i) => {
        if (p > 0.01 && p >= (i / (n - 1)) * 0.9) count = i + 1;
      });
      if (count !== last) {
        last = count;
        setLitCount(count);
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [n]);

  const reveal = (delay) => ({
    className: `transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
      shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
    }`,
    style: { transitionDelay: `${delay}ms` },
  });

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="bg-white px-6 py-24 md:px-10 md:py-28 lg:px-12"
    >
      <div className="mx-auto max-w-7xl">
        {/* Heading */}
        <div className="text-center">
          <span
            className={`inline-block text-xs font-bold uppercase tracking-[0.2em] text-[#B58A35] ${reveal(0).className}`}
            style={reveal(0).style}
          >
            Simple &amp; Convenient
          </span>

          <h2
            className={`mt-3 font-display text-3xl font-semibold tracking-tight text-[#142B45] sm:text-4xl lg:text-5xl ${reveal(100).className}`}
            style={reveal(100).style}
          >
            How EDULAB works.
          </h2>

          <p
            className={`mx-auto mt-4 max-w-2xl text-sm leading-7 text-gray-500 sm:text-base ${reveal(200).className}`}
            style={reveal(200).style}
          >
            Getting started with your university library is simple. Follow these four steps to
            begin your journey.
          </p>
        </div>

        {/* Steps */}
        <ol
          ref={gridRef}
          className="mx-auto mt-16 grid max-w-md grid-cols-1 lg:mt-20 lg:max-w-none lg:grid-cols-4 lg:gap-6"
          style={{ "--p": 0 }}
        >
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            const lit = i < litCount;
            const current = i === litCount - 1;
            const isLast = i === n - 1;
            const fill = `clamp(0, calc(var(--p) * ${n - 1} - ${i}), 1)`;

            return (
              <li
                key={step.number}
                className="relative flex gap-5 pb-12 last:pb-0 lg:block lg:pb-0"
              >
                {/* connector segment to next step */}
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[31px] top-8 h-full w-[2px] overflow-hidden bg-gray-200 lg:left-8 lg:top-[31px] lg:h-[2px] lg:w-[calc(100%+1.5rem)]"
                  >
                    <span
                      className="absolute inset-0 origin-top bg-gradient-to-b from-[#D6A84F] to-[#F3D896] lg:hidden"
                      style={{ transform: `scaleY(${fill})` }}
                    />
                    <span
                      className="absolute inset-0 hidden origin-left bg-gradient-to-r from-[#D6A84F] to-[#F3D896] lg:block"
                      style={{ transform: `scaleX(${fill})` }}
                    />
                  </span>
                )}

                {/* icon node */}
                <div
                  className={`relative z-10 grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    lit
                      ? "border-[#142B45] bg-[#142B45] text-[#D6A84F] shadow-lg shadow-[#142B45]/20"
                      : "border-gray-200 bg-white text-gray-400"
                  } ${current ? "scale-105 ring-4 ring-[#D6A84F]/25" : ""}`}
                >
                  <Icon size={27} />

                  <span
                    className={`absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full border-2 border-white text-[10px] font-bold transition-colors duration-500 ${
                      lit ? "bg-[#D6A84F] text-[#142B45]" : "bg-gray-100 text-gray-400"
                    }`}
                  >
                    {step.number}
                  </span>
                </div>

                {/* text */}
                <div className="min-w-0 pt-1 lg:pt-0">
                  <h3
                    className={`font-display text-lg font-semibold transition-colors duration-500 lg:mt-7 ${
                      lit ? "text-[#142B45]" : "text-gray-400"
                    }`}
                  >
                    {step.title}
                  </h3>

                  <p
                    className={`mt-3 max-w-xs text-sm leading-7 transition-colors duration-500 ${
                      lit ? "text-gray-500" : "text-gray-400/80"
                    }`}
                  >
                    {step.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}