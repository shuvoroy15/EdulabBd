import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Loader2, UserCircle } from "lucide-react";

import Home from "./pages/Home.jsx";
import SmoothScroll from "./components/home/SmoothScroll.jsx";
import api, { API_ORIGIN, getCurrentUser } from "./services/api";

const AuthPage = lazy(() => import("./pages/AuthPage.jsx"));
const ProfileEditModal = lazy(() => import("./pages/ProfileEditModal.jsx"));
const BookRequestModal = lazy(() => import("./pages/BookRequestModal.jsx"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard.jsx"));
const AdminPanel = lazy(() => import("./pages/AdminPanel.jsx"));

// The app has three screens: the home page, the student dashboard and the
// admin panel. Anything else (including the e-mail links) shows the home page.
function normalizePath(pathname) {
  const clean = pathname.replace(/\/+$/, "").toLowerCase();
  return clean === "/dashboard" || clean === "/admin" ? clean : "/";
}

function PageLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#F7F8FA]">
      <Loader2 className="animate-spin text-[#D6A84F]" size={34} />
    </div>
  );
}

// Profile Photo URL
const getPhotoUrl = (photo) => {
  if (!photo) return null;

  if (photo.startsWith("http")) {
    return photo;
  }

  const path = photo.replace(/\\/g, "/").replace(/^\/+/, "");

  return `${API_ORIGIN}/${path}`;
};

function ProfileAvatar({ user, size = "normal" }) {
  const [imageError, setImageError] = useState(false);
  const photoUrl = getPhotoUrl(user?.profilePhoto);

  const sizeClasses = {
    small: "h-8 w-8",
    normal: "h-10 w-10",
    large: "h-14 w-14",
  };

  const avatarSize = sizeClasses[size] || sizeClasses.normal;

  if (photoUrl && !imageError) {
    return (
      <img
        src={photoUrl}
        alt="Profile"
        className={`${avatarSize} rounded-full border border-white/20 object-cover`}
        onError={() => setImageError(true)}
      />
    );
  }

  return (
    <UserCircle
      className={`${avatarSize} text-gray-400`}
      strokeWidth={1.5}
    />
  );
}

export default function App() {
  // Which screen is open
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));
  const [postLoginPath, setPostLoginPath] = useState(null);

  // Authentication States
  const [showAuth, setShowAuth] = useState(() =>
    ["/verify-email", "/reset-password"].includes(
      window.location.pathname
    )
  );
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // Header States
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Profile Photo States
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Logout State
  const [loggingOut, setLoggingOut] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);

  // Book request form
  const [requestedBook, setRequestedBook] = useState(null);
  const [pendingBook, setPendingBook] = useState(null);

  // Refs
  const profileMenuRef = useRef(null);
  const photoInputRef = useRef(null);

  // Restore User Session
  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const response = await getCurrentUser();

        if (active && response?.user) {
          setUser(response.user);
        }
      } catch (error) {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  // Move between screens without reloading the page.
  // `to` may carry a hash, e.g. "/#collections".
  const navigate = useCallback((to, { replace = false } = {}) => {
    const [target, hash] = to.split("#");
    const nextPath = normalizePath(target || "/");
    const url = nextPath + (hash ? `#${hash}` : "");

    if (replace) window.history.replaceState({}, "", url);
    else window.history.pushState({}, "", url);

    setPath(nextPath);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);

    // Start the new screen at the top, or glide to the requested section.
    window.setTimeout(() => {
      const section = hash ? document.getElementById(hash) : null;

      if (section) {
        const top = section.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top, behavior: "smooth" });
      } else if (window.__lenis) {
        window.__lenis.scrollTo(0, { immediate: true });
      } else {
        window.scrollTo(0, 0);
      }
    }, 60);
  }, []);

  // Browser back / forward buttons
  useEffect(() => {
    const onPopState = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Dashboard and admin screens need a logged-in user (admin needs the ADMIN role).
  useEffect(() => {
    if (checkingSession || path === "/") return;

    if (!user) {
      setPostLoginPath(path);
      navigate("/", { replace: true });
      setShowAuth(true);
    } else if (path === "/admin" && user.role !== "ADMIN") {
      navigate("/", { replace: true });
    }
  }, [checkingSession, path, user, navigate]);

  useEffect(() => {
    document.title =
      path === "/dashboard"
        ? "My dashboard — Edulab"
        : path === "/admin"
          ? "Admin panel — Edulab"
          : "Edulab — University Library";
  }, [path]);

  // Close Profile Menu When Clicking Outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  // Open Authentication Popup
  const openAuth = () => {
    setShowAuth(true);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  // Close Authentication Popup
  const closeAuth = () => {
    if (
      ["/verify-email", "/reset-password"].includes(
        window.location.pathname
      )
    ) {
      window.history.replaceState({}, document.title, "/");
    }

    setShowAuth(false);
    setPendingBook(null);
    setPostLoginPath(null);
  };

  // Handle Successful Login
  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
    setShowAuth(false);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);

    // The visitor clicked a book before logging in: continue to its form.
    if (pendingBook) {
      setRequestedBook(pendingBook);
      setPendingBook(null);
      setPostLoginPath(null);
      return;
    }

    // They were sent to log in from the dashboard / admin panel: go back there.
    if (postLoginPath) {
      const allowed = postLoginPath !== "/admin" || loggedInUser.role === "ADMIN";
      setPostLoginPath(null);
      navigate(allowed ? postLoginPath : "/");
      return;
    }

    // Admins land in the admin panel straight after logging in.
    if (loggedInUser.role === "ADMIN") {
      navigate("/admin");
    }
  };

  // Click on "Request this book": open the form (login first if needed)
  const handleRequestBook = (book) => {
    if (checkingSession) return;

    if (!user) {
      setPendingBook(book);
      openAuth();
      return;
    }

    setRequestedBook(book);
  };

  // Handle Profile Photo Upload
  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("Please select a JPG, PNG, or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert("Profile photo must be smaller than 2 MB.");
      event.target.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("profilePhoto", file);

    try {
      setUploadingPhoto(true);

      const response = await api.request(
        "/auth/profile/photo",
        {
          method: "PATCH",
          body: formData,
        }
      );

      const updatedUser =
        response?.user || response?.data?.user;

      if (updatedUser) {
        setUser(updatedUser);
      }

      setProfileMenuOpen(false);

      alert("Profile photo updated successfully.");
    } catch (error) {
      alert(
        error?.message ||
          "Unable to upload profile photo. Please try again."
      );
    } finally {
      setUploadingPhoto(false);
      event.target.value = "";
    }
  };

  // Handle Logout
  const handleLogout = async () => {
    try {
      setLoggingOut(true);

      await api.request("/auth/logout", {
        method: "POST",
      });
    } catch (error) {
      // A 401 means the session already ended on the server; any other
      // failure still must not leave the user looking logged in.
      if (error?.status !== 401) {
        console.error("Logout request failed:", error);
      }
    } finally {
      setUser(null);
      setShowAuth(false);
      setMobileMenuOpen(false);
      setProfileMenuOpen(false);
      setEditingProfile(false);
      setRequestedBook(null);
      setPendingBook(null);
      setPostLoginPath(null);
      setLoggingOut(false);
      navigate("/", { replace: true });
    }
  };

  const onSecondaryScreen = path !== "/" && (checkingSession || user);
  const showDashboard = path === "/dashboard" && user;
  const showAdmin = path === "/admin" && user?.role === "ADMIN";

  // Student dashboard / admin panel
  if (onSecondaryScreen) {
    return (
      <>
        <SmoothScroll />

        <Suspense fallback={<PageLoader />}>
          {showDashboard ? (
            <StudentDashboard
              user={user}
              ProfileAvatar={ProfileAvatar}
              onNavigate={navigate}
              onLogout={handleLogout}
              loggingOut={loggingOut}
              onEditProfile={() => setEditingProfile(true)}
            />
          ) : showAdmin ? (
            <AdminPanel
              user={user}
              ProfileAvatar={ProfileAvatar}
              onNavigate={navigate}
              onLogout={handleLogout}
              loggingOut={loggingOut}
            />
          ) : (
            <PageLoader />
          )}
        </Suspense>

        {editingProfile && user && (
          <Suspense fallback={null}>
            <ProfileEditModal
              user={user}
              onClose={() => setEditingProfile(false)}
              onUpdated={(updatedUser) => {
                setUser(updatedUser);
                setEditingProfile(false);
              }}
            />
          </Suspense>
        )}
      </>
    );
  }

  // Homepage with the authentication popup on top
  return (
    <>
      <SmoothScroll />

      <Home
        user={user}
        checkingSession={checkingSession}
        profileMenuRef={profileMenuRef}
        profileMenuOpen={profileMenuOpen}
        setProfileMenuOpen={setProfileMenuOpen}
        ProfileAvatar={ProfileAvatar}
        photoInputRef={photoInputRef}
        handlePhotoUpload={handlePhotoUpload}
        uploadingPhoto={uploadingPhoto}
        handleLogout={handleLogout}
        loggingOut={loggingOut}
        openAuth={openAuth}
        onRequestBook={handleRequestBook}
        onNavigate={navigate}
        onEditProfile={() => {
          setProfileMenuOpen(false);
          setMobileMenuOpen(false);
          setEditingProfile(true);
        }}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      {showAuth && (
        <Suspense fallback={null}>
          <AuthPage onBack={closeAuth} onLogin={handleLogin} />
        </Suspense>
      )}

      {requestedBook && user && (
        <Suspense fallback={null}>
          <BookRequestModal
            book={requestedBook}
            user={user}
            onClose={() => setRequestedBook(null)}
          />
        </Suspense>
      )}

      {editingProfile && user && (
        <Suspense fallback={null}>
          <ProfileEditModal
            user={user}
            onClose={() => setEditingProfile(false)}
            onUpdated={(updatedUser) => {
              setUser(updatedUser);
              setEditingProfile(false);
            }}
          />
        </Suspense>
      )}
    </>
  );
}