import React, { useEffect, useRef, useState } from "react";
import { BookOpen, ArrowUp, GraduationCap, Mail, MapPin } from "lucide-react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const smooth = () => (prefersReducedMotion() ? "auto" : "smooth");

function goTo(e, id) {
  e.preventDefault();
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - 72;
  window.scrollTo({ top, behavior: smooth() });
}

const LINKS = [
  { id: "top", label: "Home" },
  { id: "about", label: "About EDULAB" },
  { id: "collections", label: "Collections" },
  { id: "categories", label: "Categories" },
  { id: "how-it-works", label: "How it works" },
];

const linkBase =
  "group relative inline-flex items-center text-sm text-white/60 transition-colors duration-300 hover:text-white focus-visible:outline-none focus-visible:text-white";

function Underline() {
  return (
    <span
      aria-hidden="true"
      className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 bg-[#D6A84F] transition-transform duration-300 group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none"
    />
  );
}

export default function Footer({ onLogin, email, address = "University Campus", hours }) {
  const currentYear = new Date().getFullYear();
  const footerRef = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion() || !footerRef.current) {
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
      { threshold: 0.1 }
    );
    io.observe(footerRef.current);
    return () => io.disconnect();
  }, []);

  const reveal = (delay) => ({
    className: `transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
      shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
    }`,
    style: { transitionDelay: `${delay}ms` },
  });

  return (
    <footer
      ref={footerRef}
      className="relative overflow-hidden bg-[#0D2035] px-6 pt-16 text-white md:px-10 lg:px-12"
    >
      {/* top hairline + glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D6A84F]/60 to-transparent" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-72 w-[40rem] max-w-full -translate-x-1/2 rounded-full bg-[#D6A84F]/[0.07] blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-12 border-b border-white/10 pb-12 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div
            className={`lg:col-span-2 ${reveal(0).className}`}
            style={reveal(0).style}
          >
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: smooth() });
              }}
              className="group inline-flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]/70"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#D6A84F] text-[#142B45] transition duration-300 group-hover:-rotate-6 group-hover:scale-105 motion-reduce:transition-none">
                <BookOpen size={25} />
              </span>

              <span className="font-display text-2xl font-extrabold tracking-tight">
                Edulab<span className="text-[#D6A84F]">.</span>
              </span>
            </a>

            <p className="mt-6 max-w-md text-sm leading-7 text-white/55">
              A smarter university library experience. Discover books, explore knowledge, and
              make every learning opportunity count.
            </p>

            <div className="mt-6 flex items-center gap-3 text-sm text-white/60">
              <GraduationCap size={19} className="text-[#D6A84F]" />
              University Library Management System
            </div>
          </div>

          {/* Quick links */}
          <nav
            aria-label="Footer"
            className={reveal(120).className}
            style={reveal(120).style}
          >
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#D6A84F]">
              Quick Links
            </h3>

            <ul className="mt-6 space-y-4">
              {LINKS.map((l) => (
                <li key={l.id}>
                  <a href={`#${l.id}`} onClick={(e) => goTo(e, l.id)} className={linkBase}>
                    {l.label}
                    <Underline />
                  </a>
                </li>
              ))}
              <li>
                <button type="button" onClick={onLogin} className={linkBase}>
                  Student Login
                  <Underline />
                </button>
              </li>
            </ul>
          </nav>

          {/* Contact */}
          <div className={reveal(240).className} style={reveal(240).style}>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#D6A84F]">
              Get In Touch
            </h3>

            <ul className="mt-6 space-y-5 text-sm text-white/60">
              <li className="flex items-start gap-3">
                <Mail size={18} className="mt-0.5 shrink-0 text-[#D6A84F]" />
                {email ? (
                  <a
                    href={`mailto:${email}`}
                    className="transition-colors duration-300 hover:text-white"
                  >
                    {email}
                  </a>
                ) : (
                  <span>University Library Support</span>
                )}
              </li>

              <li className="flex items-start gap-3">
                <MapPin size={18} className="mt-0.5 shrink-0 text-[#D6A84F]" />
                <span>{address}</span>
              </li>

              {hours && (
                <li className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs leading-6 text-white/55">
                  <span className="block font-semibold text-white/80">Opening hours</span>
                  {hours}
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-center justify-between gap-5 py-8 text-center sm:flex-row sm:text-left">
          <p className="text-xs text-white/40">© {currentYear} EDULAB. All rights reserved.</p>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: smooth() })}
            className="group inline-flex items-center gap-3 text-xs font-medium text-white/50 transition-colors duration-300 hover:text-[#D6A84F] focus-visible:outline-none focus-visible:text-[#D6A84F]"
          >
            Back to top
            <span className="grid h-9 w-9 place-items-center rounded-full border border-white/15 transition duration-300 group-hover:-translate-y-1 group-hover:border-[#D6A84F] group-hover:bg-[#D6A84F] group-hover:text-[#142B45] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
              <ArrowUp size={15} />
            </span>
          </button>
        </div>

        {/* Oversized wordmark, cropped at the bottom edge */}
        <div
          aria-hidden="true"
          className="-mb-[0.14em] select-none overflow-hidden text-center"
        >
          <p
            className={`font-display text-[26vw] font-extrabold leading-[0.8] tracking-tighter transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:text-[15rem] ${
              shown ? "translate-y-0 opacity-100" : "translate-y-1/2 opacity-0"
            }`}
            style={{
              transitionDelay: "300ms",
              backgroundImage:
                "linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.02) 85%)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            Edulab
          </p>
        </div>
      </div>
    </footer>
  );
}