import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";

const BARS = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 2, 1, 3, 2, 1];

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function CTASection({ onGetStarted }) {
  const sectionRef = useRef(null);
  const panelRef = useRef(null);
  const frame = useRef(0);
  const [shown, setShown] = useState(false);

  /* Scroll reveal */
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
      { threshold: 0.2 }
    );
    io.observe(sectionRef.current);
    return () => io.disconnect();
  }, []);

  /* Cursor spotlight + card parallax (mouse only, no re-renders) */
  const onPointerMove = (e) => {
    if (e.pointerType !== "mouse") return;
    const el = panelRef.current;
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
    const el = panelRef.current;
    if (!el) return;
    el.style.setProperty("--px", "0");
    el.style.setProperty("--py", "0");
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const reveal = (delay) => ({
    className: `transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
      shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
    }`,
    style: { transitionDelay: `${delay}ms` },
  });

  return (
    <section
      id="get-started"
      ref={sectionRef}
      className="bg-[#F7F8FA] px-6 py-20 md:px-10 md:py-24 lg:px-12"
    >
      <style>{`
        @keyframes cl-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
        @keyframes cl-gloss { 0% { transform: translateX(-160%) skewX(-18deg); } 55%,100% { transform: translateX(320%) skewX(-18deg); } }
        .cl-float { animation: cl-float 6s ease-in-out infinite; }
        .cl-gloss { animation: cl-gloss 7s ease-in-out 1.5s infinite; }
        @media (prefers-reduced-motion: reduce) { .cl-float, .cl-gloss { animation: none !important; } }
      `}</style>

      <div
        ref={panelRef}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        className={`relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-[#142B45] px-7 py-14 sm:px-12 sm:py-16 lg:px-16 ${reveal(0).className}`}
        style={reveal(0).style}
      >
        {/* Background decorations */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)",
            backgroundSize: "26px 26px",
            WebkitMaskImage: "radial-gradient(ellipse at 80% 50%, #000 10%, transparent 70%)",
            maskImage: "radial-gradient(ellipse at 80% 50%, #000 10%, transparent 70%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden md:block"
          style={{
            background:
              "radial-gradient(520px circle at var(--mx, 75%) var(--my, 40%), rgba(214,168,79,0.14), transparent 60%)",
          }}
        />
        <div className="absolute -right-20 -top-32 h-80 w-80 rounded-full border border-white/10" />
        <div className="absolute -right-8 -top-20 h-56 w-56 rounded-full border border-white/10" />
        <div className="absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-[#D6A84F]/10 blur-3xl" />

        <div className="relative z-10 grid items-center gap-14 lg:grid-cols-[1fr_auto] lg:gap-20">
          {/* Copy */}
          <div className="max-w-2xl">
            <div
              className={`inline-flex items-center gap-2 rounded-full border border-[#D6A84F]/30 bg-[#D6A84F]/10 px-4 py-2 text-xs font-semibold text-[#D6A84F] ${reveal(150).className}`}
              style={reveal(150).style}
            >
              <GraduationCap size={16} />
              Your Learning Journey Starts Here
            </div>

            <h2
              className={`mt-6 font-display text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl ${reveal(250).className}`}
              style={reveal(250).style}
            >
              Ready to explore a world of knowledge?
            </h2>

            <p
              className={`mt-5 max-w-xl text-sm leading-8 text-white/65 sm:text-base ${reveal(350).className}`}
              style={reveal(350).style}
            >
              Join EDULAB and discover a smarter, more convenient way to explore your university
              library resources.
            </p>

            <div className={reveal(450).className} style={reveal(450).style}>
              <button
                type="button"
                onClick={onGetStarted}
                className="group relative mt-8 inline-flex items-center gap-3 overflow-hidden rounded-xl bg-[#D6A84F] px-7 py-4 text-sm font-bold text-[#142B45] shadow-[0_14px_34px_-10px_rgba(214,168,79,0.7)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#E5BD70] hover:shadow-[0_20px_40px_-10px_rgba(214,168,79,0.85)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/50 to-transparent transition-transform duration-700 group-hover:translate-x-[300%] motion-reduce:hidden"
                />
                <span className="relative">Get Started</span>
                <ArrowRight
                  size={18}
                  className="relative transition-transform duration-300 group-hover:translate-x-1"
                />
              </button>
            </div>
          </div>

          {/* Student library card */}
          <div
            aria-hidden="true"
            className={`mx-auto w-full max-w-[20rem] sm:max-w-[22rem] ${
              shown ? "translate-x-0 rotate-0 opacity-100" : "translate-x-10 rotate-6 opacity-0"
            } transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none`}
            style={{ transitionDelay: "400ms" }}
          >
            <div className="cl-float relative">
              {/* back card */}
              <div className="absolute inset-0 -rotate-6 translate-x-3 translate-y-3 rounded-2xl bg-[#D6A84F]/80 shadow-xl" />

              {/* front card */}
              <div
                className="relative aspect-[1.586/1] overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#25476a] via-[#1a3452] to-[#0F2238] p-5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.7)] transition-transform duration-300 ease-out will-change-transform sm:p-6"
                style={{
                  transform:
                    "perspective(900px) rotateY(calc(var(--px, 0) * 10deg)) rotateX(calc(var(--py, 0) * -8deg)) rotate(-3deg)",
                }}
              >
                <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full border border-white/10" />
                <div className="absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-[#D6A84F]/10 blur-2xl" />

                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#D6A84F] text-[#142B45]">
                      <BookOpen size={17} />
                    </span>
                    <span className="font-display text-lg font-extrabold tracking-tight text-white">
                      edulab<span className="text-[#D6A84F]">.</span>
                    </span>
                  </div>
                  <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/50">
                    Student
                  </span>
                </div>

                {/* chip */}
                <div className="relative mt-6 h-8 w-11 rounded-md bg-gradient-to-br from-[#F3D896] to-[#D6A84F] sm:mt-8 sm:h-9 sm:w-12">
                  <span className="absolute inset-x-0 top-1/2 h-px bg-[#142B45]/25" />
                  <span className="absolute inset-y-0 left-1/3 w-px bg-[#142B45]/25" />
                  <span className="absolute inset-y-0 right-1/3 w-px bg-[#142B45]/25" />
                </div>

                <div className="relative mt-4 flex items-end justify-between sm:mt-5">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45">
                      Library Card
                    </p>
                    <p className="mt-1 font-mono text-sm tracking-[0.18em] text-white/90">
                      0000 0000
                    </p>
                  </div>

                  <div className="flex h-8 items-stretch gap-[2px] rounded-sm bg-white/90 px-1.5 py-1">
                    {BARS.map((w, i) => (
                      <span
                        key={i}
                        className="bg-[#142B45]"
                        style={{ width: `${w}px` }}
                      />
                    ))}
                  </div>
                </div>

                {/* gloss */}
                <span className="pointer-events-none absolute inset-0 overflow-hidden">
                  <span className="cl-gloss absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}