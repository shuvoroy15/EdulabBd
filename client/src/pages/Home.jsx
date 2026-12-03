
import React from "react";

import Header from "../components/home/Header";
import HeroBanner from "../components/home/HeroBanner";
import FeaturedBooks from "../components/home/FeaturedBooks";
import BookCategories from "../components/home/BookCategories";
import WhyChooseUs from "../components/home/WhyChooseUs";
import HowItWorks from "../components/home/HowItWorks";
import CTASection from "../components/home/CTASection";
import Footer from "../components/home/Footer";

export default function Home({
  user,
  onEditProfile,
  onNavigate,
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
  onRequestBook,
  mobileMenuOpen,
  setMobileMenuOpen,
}) {
  return (
    <>
      <Header
        user={user}
        onEditProfile={onEditProfile}
        onNavigate={onNavigate}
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
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      <main>
        <HeroBanner onRequest={onRequestBook} />
        <FeaturedBooks onRequestBook={onRequestBook} />
        <BookCategories />
        <WhyChooseUs />
        <HowItWorks />
        <CTASection onGetStarted={openAuth} />
      </main>

      <Footer />
    </>
  );
}
