import React, { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { SiteProvider } from './context/SiteContext';
import { AuthProvider } from './context/AuthContext';
import { PublicLayout } from './components/layout/PublicLayout';

// Public Guest-Facing Pages
import { HomePage } from './pages/public/HomePage';
import { RoomsPage } from './pages/public/RoomsPage';
import { RoomDetailPage } from './pages/public/RoomDetailPage';
import { OffersPage } from './pages/public/OffersPage';
import { DiningPage } from './pages/public/DiningPage';
import { ExperiencesPage } from './pages/public/ExperiencesPage';
import { GalleryPage } from './pages/public/GalleryPage';
import { StoryPage } from './pages/public/StoryPage';
import { ContactPage } from './pages/public/ContactPage';
import { PolicyPage } from './pages/public/PolicyPage';
import { BookingPage } from './pages/public/BookingPage';
import { ManageBookingPage } from './pages/public/ManageBookingPage';

// Hotel Management System (/admin) Pages
import AdminLayout from './pages/admin/AdminLayout';
import AdminOverview from './pages/admin/AdminOverview';
import AdminReservations from './pages/admin/AdminReservations';
import AdminRooms from './pages/admin/AdminRooms';
import AdminInventory from './pages/admin/AdminInventory';
import AdminPricing from './pages/admin/AdminPricing';
import AdminOffers from './pages/admin/AdminOffers';
import AdminGuests from './pages/admin/AdminGuests';
import AdminCms from './pages/admin/AdminCms';
import AdminMedia from './pages/admin/AdminMedia';
import AdminReports from './pages/admin/AdminReports';
import AdminStaff from './pages/admin/AdminStaff';
import AdminChannels from './pages/admin/AdminChannels';
import AdminStories from './pages/admin/AdminStories';
import AdminSocialPlanner from './pages/admin/AdminSocialPlanner';
import AdminAnalytics from './pages/admin/AdminAnalytics';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function NotFoundPage() {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center px-6 text-center bg-[#F7F5F0] text-[#292A27]">
      <p className="text-xs uppercase tracking-[0.22em] text-[#77553E] mb-3">404 · Page Not Found</p>
      <h1 className="font-serif text-4xl sm:text-5xl text-[#293B32] font-light">
        This corridor leads no further.
      </h1>
      <p className="mt-4 text-sm text-[#6B6A62] max-w-md">
        The page you requested may have moved, or the address may contain a typo.
      </p>
      <div className="mt-8 flex items-center gap-4">
        <Link
          to="/"
          className="px-6 py-3 bg-[#293B32] text-white text-xs uppercase tracking-[0.18em] hover:bg-[#1F2E27] transition-colors"
        >
          Return Home
        </Link>
        <Link
          to="/book"
          className="px-6 py-3 border border-[#293B32] text-[#293B32] text-xs uppercase tracking-[0.18em] hover:bg-[#EEE8DC] transition-colors"
        >
          Reserve a Stay
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SiteProvider>
          <AuthProvider>
            <ScrollToTop />
            <Routes>
              {/* Application A: Public Hotel Website */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/rooms" element={<RoomsPage />} />
                <Route path="/rooms/:slug" element={<RoomDetailPage />} />
                <Route path="/offers" element={<OffersPage />} />
                <Route path="/dining" element={<DiningPage />} />
                <Route path="/experiences" element={<ExperiencesPage />} />
                <Route path="/gallery" element={<GalleryPage />} />
                <Route path="/story" element={<StoryPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/policies/:type" element={<PolicyPage />} />
                <Route path="/book" element={<BookingPage />} />
                <Route path="/manage-booking" element={<ManageBookingPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Application B: Hotel Management System */}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminOverview />} />
                <Route path="reservations" element={<AdminReservations />} />
                <Route path="channels" element={<AdminChannels />} />
                <Route path="rooms" element={<AdminRooms />} />
                <Route path="inventory" element={<AdminInventory />} />
                <Route path="pricing" element={<AdminPricing />} />
                <Route path="offers" element={<AdminOffers />} />
                <Route path="guests" element={<AdminGuests />} />
                <Route path="stories" element={<AdminStories />} />
                <Route path="social" element={<AdminSocialPlanner />} />
                <Route path="cms" element={<AdminCms />} />
                <Route path="media" element={<AdminMedia />} />
                <Route path="analytics" element={<AdminAnalytics />} />
                <Route path="reports" element={<AdminReports />} />
                <Route path="staff" element={<AdminStaff />} />
              </Route>
            </Routes>
          </AuthProvider>
        </SiteProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
