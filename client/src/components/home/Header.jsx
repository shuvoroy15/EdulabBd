import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowRight,
  BookOpen,
  Menu,
  X,
  LogOut,
  Camera,
  ChevronDown,
  Loader2,
  Pencil,
  LayoutDashboard,
  ShieldCheck,
} from "lucide-react";

/* Menu order: Home, About, then the sections, and Contact last.
   Each id must exist on the page:
   top = HeroBanner, about = WhyChooseUs,
   collections = FeaturedBooks, categories = BookCategories,
   how-it-works = HowItWorks, get-started = CTASection (Contact). */
const NAV_ITEMS = [
  { id: "top", label: "Home" },
  { id: "collections", label: "Collections" },
  { id: "categories", label: "Categories" },
  { id: "about", label: "About" },
  { id: "how-it-works", label: "How it works" },
  { id: "get-started", label: "Contact" },
];

const HEADER_OFFSET = 84;

export default function Header({
  user,
  checkingSession,
  profileMenuRef,
  profileMenuOpen,
  setProfileMenuOpen,
  ProfileAvatar,
  photoInputRef,
  handlePhotoUpload,
  uploadingPhoto,
  handleLogout,
  loggingOut,
  openAuth,
  onEditProfile,
  onNavigate,
  mobileMenuOpen,
  setMobileMenuOpen,
}) {
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, show: false });

  const navRef = useRef(null);
  const linkRefs = useRef({});
  const progressRef = useRef(null);

  const displayName = user?.fullName || user?.name || "Student";

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Smooth scroll to a section ---------- */
  const goTo = useCallback(
    (e, id) => {
      e.preventDefault();

      const run = () => {
        if (id === "top") {
          window.scrollTo({
            top: 0,
            behavior: prefersReducedMotion() ? "auto" : "smooth",
          });
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
          return;
        }

        const el =
          document.getElementById(id) ||
          null;

        if (!el) return;

        const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
        window.scrollTo({
          top,
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
        window.history.replaceState(null, "", `#${id}`);
      };

      if (mobileMenuOpen) {
        // let the menu close and the page scroll-lock release first
        setMobileMenuOpen(false);
        setTimeout(run, 80);
      } else {
        run();
      }
    },
    [mobileMenuOpen, setMobileMenuOpen]
  );

  /* ---------- Scroll state + progress bar (no re-render per frame) ---------- */
  useEffect(() => {
    let ticking = false;

    const update = () => {
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(y / max, 1) : 0;

      setScrolled(y > 24);

      // active section: the nav section that crosses the probe line
      const probe = HEADER_OFFSET + window.innerHeight * 0.2;
      let current = null;
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= probe && r.bottom > probe) {
          current = item.id;
          break;
        }
      }
      setActiveId((prev) => (prev === current ? prev : current));

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`;
      }
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  /* ---------- Sliding indicator position ---------- */
  const measureIndicator = useCallback(() => {
    const el = activeId ? linkRefs.current[activeId] : null;
    if (el) {
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth, show: true });
    } else {
      setIndicator((prev) => ({ ...prev, show: false }));
    }
  }, [activeId]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator]);

  useEffect(() => {
    window.addEventListener("resize", measureIndicator);
    return () => window.removeEventListener("resize", measureIndicator);
  }, [measureIndicator]);

  /* ---------- Escape key + body scroll lock ---------- */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setProfileMenuOpen, setMobileMenuOpen]);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    if (mobileMenuOpen) window.__lenis?.stop();
    else window.__lenis?.start();
    return () => {
      document.body.style.overflow = "";
      window.__lenis?.start();
    };
  }, [mobileMenuOpen]);

  /* ---------- Close profile menu on outside click ---------- */
  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const onDown = (e) => {
      if (profileMenuRef?.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [profileMenuOpen, profileMenuRef, setProfileMenuOpen]);

  /* ---------- Close mobile menu when the screen becomes desktop-size ---------- */
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const onChange = (e) => {
      if (e.matches) setMobileMenuOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [setMobileMenuOpen]);

  const openAuthFromMobile = () => {
    setMobileMenuOpen(false);
    if (openAuth) openAuth();
  };

  const solid = scrolled || mobileMenuOpen;

  return (
    <header  className={`fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#0F2238] text-white shadow-[0_12px_40px_-16px_rgba(0,0,0,0.6)] transition-all duration-500 motion-reduce:transition-none`}
    >
      <div
        className={`mx-auto flex max-w-7xl items-center justify-between px-6 transition-all duration-500 motion-reduce:transition-none ${
          scrolled ? "py-3" : "py-5"
        }`}
      >
        {/* LOGO */}
        <a
          href="#top"
          onClick={(e) => goTo(e, "top")}
          className="group flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]/70"
        >
          <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-[#D6A84F] text-[#142B45] shadow-[0_0_0_0_rgba(214,168,79,0.5)] transition-all duration-300 group-hover:-rotate-6 group-hover:scale-105 group-hover:shadow-[0_0_28px_2px_rgba(214,168,79,0.45)] motion-reduce:transition-none">
            <BookOpen size={22} />
          </span>

          <span className="font-display text-2xl font-extrabold tracking-tight">
            edulab<span className="text-[#D6A84F]">.</span>
          </span>
        </a>

        {/* DESKTOP NAVIGATION */}
        <nav
          ref={navRef}
          aria-label="Primary"
          className="relative hidden items-center rounded-full border border-white/10 bg-white/5 p-1 text-sm font-medium backdrop-blur-md xl:flex"
        >
          {/* sliding active pill */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 top-1 rounded-full bg-white/10 ring-1 ring-white/10 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              left: indicator.left,
              width: indicator.width,
              opacity: indicator.show ? 1 : 0,
            }}
          >
            <span className="absolute -bottom-px left-1/2 h-[2px] w-6 -translate-x-1/2 rounded-full bg-[#D6A84F]" />
          </span>

          {NAV_ITEMS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                ref={(el) => {
                  linkRefs.current[item.id] = el;
                }}
                href={`#${item.id}`}
                onClick={(e) => goTo(e, item.id)}
                aria-current={isActive ? "true" : undefined}
                className={`relative z-10 rounded-full px-5 py-2 transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]/70 ${
                  isActive
                    ? "text-[#D6A84F]"
                    : "text-white/80 hover:text-white"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* DESKTOP AUTH / PROFILE */}
        <div className="hidden items-center gap-3 xl:flex">
          {checkingSession ? (
            <Loader2 className="animate-spin text-[#D6A84F]" size={21} />
          ) : user ? (
            <div className="relative" ref={profileMenuRef}>
              <button
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                className="flex items-center gap-3 rounded-full border border-white/20 bg-white/10 py-1.5 pl-2 pr-4 backdrop-blur-md transition duration-300 hover:border-[#D6A84F]/50 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]/70"
              >
                <span className="relative">
                  <ProfileAvatar
                    key={user.profilePhoto || "default"}
                    user={user}
                    size="small"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#142B45] bg-emerald-400" />
                </span>

                <span className="max-w-[140px] truncate text-sm font-semibold">
                  {displayName}
                </span>

                <ChevronDown
                  size={16}
                  className={`transition-transform duration-300 ${
                    profileMenuOpen ? "rotate-180 text-[#D6A84F]" : ""
                  }`}
                />
              </button>

              {/* dropdown stays mounted so it can animate in and out */}
              <div
                role="menu"
                aria-hidden={!profileMenuOpen}
                className={`absolute right-0 top-full mt-3 w-72 origin-top-right overflow-hidden rounded-2xl border border-gray-100 bg-white text-[#202938] shadow-[0_24px_60px_-12px_rgba(10,25,45,0.55)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  profileMenuOpen
                    ? "visible translate-y-0 scale-100 opacity-100"
                    : "pointer-events-none invisible -translate-y-2 scale-95 opacity-0"
                }`}
              >
                <div className="relative border-b border-gray-100 bg-[#F7F8FA] p-5">
                  <span className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#D6A84F] via-[#f0cf8a] to-[#D6A84F]" />
                  <div className="flex items-center gap-3">
                    <ProfileAvatar
                      key={user.profilePhoto || "default"}
                      user={user}
                    />

                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#142B45]">
                        {displayName}
                      </p>

                      <p className="truncate text-xs text-gray-500">
                        {user.email}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3">
                  {user.role === "ADMIN" && (
                    <button
                      role="menuitem"
                      tabIndex={profileMenuOpen ? 0 : -1}
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onNavigate?.("/admin");
                      }}
                      className="group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#142B45] transition hover:bg-[#F7F8FA]"
                    >
                      <ShieldCheck
                        size={18}
                        className="text-[#A47B31] transition-transform duration-300 group-hover:scale-110"
                      />
                      Admin panel
                    </button>
                  )}

                  <button
                    role="menuitem"
                    tabIndex={profileMenuOpen ? 0 : -1}
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onNavigate?.("/dashboard");
                    }}
                    className="group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#142B45] transition hover:bg-[#F7F8FA]"
                  >
                    <LayoutDashboard
                      size={18}
                      className="text-[#A47B31] transition-transform duration-300 group-hover:scale-110"
                    />
                    My dashboard
                  </button>

                  <button
                    role="menuitem"
                    tabIndex={profileMenuOpen ? 0 : -1}
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onEditProfile?.();
                    }}
                    className="group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#142B45] transition hover:bg-[#F7F8FA]"
                  >
                    <Pencil
                      size={18}
                      className="text-[#A47B31] transition-transform duration-300 group-hover:scale-110"
                    />
                    Edit profile
                  </button>

                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />

                  <button
                    role="menuitem"
                    tabIndex={profileMenuOpen ? 0 : -1}
                    onClick={() => photoInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#142B45] transition hover:bg-[#F7F8FA] disabled:opacity-50"
                  >
                    {uploadingPhoto ? (
                      <Loader2 size={18} className="animate-spin text-[#A47B31]" />
                    ) : (
                      <Camera
                        size={18}
                        className="text-[#A47B31] transition-transform duration-300 group-hover:scale-110"
                      />
                    )}

                    {uploadingPhoto ? "Uploading photo..." : "Change profile photo"}
                  </button>

                  <button
                    role="menuitem"
                    tabIndex={profileMenuOpen ? 0 : -1}
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <LogOut
                      size={18}
                      className="transition-transform duration-300 group-hover:translate-x-0.5"
                    />
                    {loggingOut ? "Logging out..." : "Logout"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <button
                onClick={openAuth}
                className="rounded-full px-5 py-2.5 text-sm font-semibold text-white/90 transition duration-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]/70"
              >
                Log in
              </button>

              <button
                onClick={openAuth}
                className="group relative overflow-hidden rounded-full bg-[#D6A84F] px-5 py-2.5 text-sm font-bold text-[#142B45] shadow-[0_8px_24px_-8px_rgba(214,168,79,0.6)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#e5bd70] hover:shadow-[0_14px_30px_-8px_rgba(214,168,79,0.75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                {/* shine sweep */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/50 to-transparent transition-transform duration-700 group-hover:translate-x-[300%] motion-reduce:hidden"
                />
                <span className="relative inline-flex items-center">
                  Student access
                  <ArrowRight
                    className="ml-2 transition-transform duration-300 group-hover:translate-x-1"
                    size={16}
                  />
                </span>
              </button>
            </>
          )}
        </div>

        {/* MOBILE MENU BUTTON */}
        <button
          className="relative grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6A84F]/70 xl:hidden"
          aria-label="Toggle menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          <Menu
            size={22}
            className={`absolute transition-all duration-300 motion-reduce:transition-none ${
              mobileMenuOpen ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"
            }`}
          />
          <X
            size={22}
            className={`absolute transition-all duration-300 motion-reduce:transition-none ${
              mobileMenuOpen ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"
            }`}
          />
        </button>
      </div>

      {/* MOBILE MENU (height animates via grid-rows) */}
      <div
        className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none xl:hidden ${
          mobileMenuOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <nav
            aria-label="Mobile"
            className="flex max-h-[calc(100vh-76px)] flex-col gap-1 overflow-y-auto px-6 pb-8 pt-3"
          >
            {NAV_ITEMS.map((item, i) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                tabIndex={mobileMenuOpen ? 0 : -1}
                onClick={(e) => goTo(e, item.id)}
                style={{ transitionDelay: mobileMenuOpen ? `${120 + i * 70}ms` : "0ms" }}
                className={`flex items-center justify-between rounded-2xl px-4 py-4 text-lg font-semibold transition-all duration-500 motion-reduce:transition-none ${
                  mobileMenuOpen ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                } ${
                  activeId === item.id
                    ? "bg-white/10 text-[#D6A84F]"
                    : "text-white/85 hover:bg-white/5"
                }`}
              >
                {item.label}
                <ArrowRight size={18} className="text-white/40" />
              </a>
            ))}

            <div
              style={{ transitionDelay: mobileMenuOpen ? "360ms" : "0ms" }}
              className={`mt-4 border-t border-white/15 pt-6 transition-all duration-500 motion-reduce:transition-none ${
                mobileMenuOpen ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
              }`}
            >
              {checkingSession ? (
                <Loader2 className="animate-spin text-[#D6A84F]" size={22} />
              ) : user ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <ProfileAvatar
                      key={user.profilePhoto || "default"}
                      user={user}
                    />

                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{displayName}</p>

                      <p className="truncate text-xs text-white/55">{user.email}</p>
                    </div>
                  </div>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    id="mobile-profile-photo"
                    onChange={handlePhotoUpload}
                  />

                  {user.role === "ADMIN" && (
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigate?.("/admin");
                      }}
                      className="w-full rounded-full bg-[#D6A84F] px-5 py-3 text-left font-bold text-[#142B45] transition active:scale-[0.98]"
                    >
                      <ShieldCheck size={17} className="mr-2 inline" />
                      Admin panel
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate?.("/dashboard");
                    }}
                    className="w-full rounded-full border border-white/30 px-5 py-3 text-left font-semibold transition hover:bg-white/10"
                  >
                    <LayoutDashboard size={17} className="mr-2 inline" />
                    My dashboard
                  </button>

                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onEditProfile?.();
                    }}
                    className="w-full rounded-full border border-white/30 px-5 py-3 text-left font-semibold transition hover:bg-white/10"
                  >
                    <Pencil size={16} className="mr-2 inline" />
                    Edit profile
                  </button>

                  <button
                    onClick={() =>
                      document.getElementById("mobile-profile-photo")?.click()
                    }
                    disabled={uploadingPhoto}
                    className="w-full rounded-full border border-white/30 px-5 py-3 text-left font-semibold transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <Camera size={17} className="mr-2 inline" />
                    {uploadingPhoto ? "Uploading photo..." : "Change profile photo"}
                  </button>

                  <button
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="w-full rounded-full border border-white/30 px-5 py-3 text-left font-semibold transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <LogOut size={16} className="mr-2 inline" />
                    {loggingOut ? "Logging out..." : "Logout"}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <button
                    onClick={openAuthFromMobile}
                    className="rounded-full border border-white/30 px-5 py-3.5 text-left font-semibold transition hover:bg-white/10"
                  >
                    Log in
                  </button>

                  <button
                    onClick={openAuthFromMobile}
                    className="rounded-full bg-[#D6A84F] px-5 py-3.5 text-left font-bold text-[#142B45] transition active:scale-[0.98]"
                  >
                    Student access
                    <ArrowRight className="ml-2 inline" size={16} />
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>
      </div>

      {/* SCROLL PROGRESS */}
      <div className="pointer-events-none absolute inset-x-0 -bottom-px h-[2px]">
        <div
          ref={progressRef}
          className="h-full origin-left bg-gradient-to-r from-[#D6A84F] via-[#f3d896] to-[#D6A84F]"
          style={{ transform: "scaleX(0)" }}
        />
      </div>
    </header>
  );
}