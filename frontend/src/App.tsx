import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PublicLayout } from '@/layouts/PublicLayout';
import { GuestRoute, ProtectedRoute } from '@/routes/ProtectedRoute';
import { ScrollToHash } from '@/routes/ScrollToHash';
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import Landing from '@/pages/Landing';
import NotFound from '@/pages/NotFound';
import Services from '@/pages/Services';

// Everything behind a sign-in (and the rarely visited public pages) loads on demand,
// so first-time visitors download only the landing page, search and auth screens.
const page = <T extends { default: ComponentType }>(loader: () => Promise<T>) => lazy(loader);
const named = <M extends Record<string, ComponentType>>(loader: () => Promise<M>, key: keyof M) =>
  lazy(() => loader().then((m) => ({ default: m[key] })));

const DashboardLayout = named(() => import('@/layouts/DashboardLayout'), 'DashboardLayout');
const ServiceDetail = page(() => import('@/pages/ServiceDetail'));
const ProviderDetail = page(() => import('@/pages/ProviderDetail'));
const Book = page(() => import('@/pages/Book'));
const Notifications = page(() => import('@/pages/Notifications'));
const ForgotPassword = page(() => import('@/pages/auth/ForgotPassword'));
const ResetPassword = page(() => import('@/pages/auth/ResetPassword'));
const VerifyEmail = page(() => import('@/pages/auth/VerifyEmail'));
const About = named(() => import('@/pages/StaticPages'), 'About');
const Contact = named(() => import('@/pages/StaticPages'), 'Contact');
const Faq = named(() => import('@/pages/StaticPages'), 'Faq');
const Terms = named(() => import('@/pages/StaticPages'), 'Terms');
const Privacy = named(() => import('@/pages/StaticPages'), 'Privacy');

const CustomerOverview = named(() => import('@/pages/dashboard/Overview'), 'CustomerOverview');
const ProviderOverview = named(() => import('@/pages/dashboard/Overview'), 'ProviderOverview');
const AdminOverview = named(() => import('@/pages/dashboard/Overview'), 'AdminOverview');
const CustomerProfile = page(() => import('@/pages/customer/Profile'));
const CustomerSettings = page(() => import('@/pages/customer/Settings'));
const MyBookings = page(() => import('@/pages/customer/MyBookings'));
const BookingDetails = page(() => import('@/pages/customer/BookingDetails'));
const Favorites = page(() => import('@/pages/customer/Favorites'));
const MyReviews = page(() => import('@/pages/customer/MyReviews'));

const MyServices = page(() => import('@/pages/provider/MyServices'));
const ServiceForm = page(() => import('@/pages/provider/ServiceForm'));
const ProfileSettings = page(() => import('@/pages/provider/ProfileSettings'));
const BookingRequests = named(() => import('@/pages/provider/BookingsList'), 'BookingRequests');
const Appointments = named(() => import('@/pages/provider/BookingsList'), 'Appointments');
const Availability = page(() => import('@/pages/provider/Availability'));
const ProviderReviews = page(() => import('@/pages/provider/Reviews'));
const Earnings = page(() => import('@/pages/provider/Earnings'));

const Categories = page(() => import('@/pages/admin/Categories'));
const Verification = page(() => import('@/pages/admin/Verification'));
const AdminUsers = page(() => import('@/pages/admin/Users'));
const AdminServices = page(() => import('@/pages/admin/Services'));
const AdminBookings = page(() => import('@/pages/admin/Bookings'));
const AdminReviews = page(() => import('@/pages/admin/Reviews'));
const Complaints = page(() => import('@/pages/admin/Complaints'));
const Analytics = page(() => import('@/pages/admin/Analytics'));
const AdminSettings = page(() => import('@/pages/admin/Settings'));

const Fallback = () => <div role="status" aria-label="Loading" className="container-page py-16"><div className="h-64 animate-pulse rounded-xl bg-slate-200/70" /></div>;

export default function App() {
  return (
    <>
      <ScrollToHash />
      <Suspense fallback={<Fallback />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Landing />} />
            <Route path="services" element={<Services />} />
            <Route path="services/:id" element={<ServiceDetail />} />
            <Route path="providers/:id" element={<ProviderDetail />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="faq" element={<Faq />} />
            <Route path="terms" element={<Terms />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
            <Route element={<PublicLayout />}>
              <Route path="book/:serviceId" element={<Book />} />
            </Route>
          </Route>

          {/* Outside GuestRoute: emailed links must also work in a browser that is still signed in. */}
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="verify-email" element={<VerifyEmail />} />

          <Route element={<GuestRoute />}>
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
          </Route>

          <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
            <Route path="customer" element={<DashboardLayout />}>
              <Route index element={<CustomerOverview />} />
              <Route path="profile" element={<CustomerProfile />} />
              <Route path="settings" element={<CustomerSettings />} />
              <Route path="bookings" element={<MyBookings />} />
              <Route path="bookings/:id" element={<BookingDetails />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="favorites" element={<Favorites />} />
              <Route path="reviews" element={<MyReviews />} />
              <Route path="*" element={<Navigate to="/customer" replace />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={['PROVIDER']} />}>
            <Route path="provider" element={<DashboardLayout />}>
              <Route index element={<ProviderOverview />} />
              <Route path="services" element={<MyServices />} />
              <Route path="services/new" element={<ServiceForm />} />
              <Route path="services/:id/edit" element={<ServiceForm />} />
              <Route path="profile" element={<ProfileSettings />} />
              <Route path="requests" element={<BookingRequests />} />
              <Route path="appointments" element={<Appointments />} />
              <Route path="availability" element={<Availability />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="reviews" element={<ProviderReviews />} />
              <Route path="earnings" element={<Earnings />} />
              <Route path="*" element={<Navigate to="/provider" replace />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="admin" element={<DashboardLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="categories" element={<Categories />} />
              <Route path="verification" element={<Verification />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="services" element={<AdminServices />} />
              <Route path="bookings" element={<AdminBookings />} />
              <Route path="reviews" element={<AdminReviews />} />
              <Route path="complaints" element={<Complaints />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="settings" element={<AdminSettings />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
