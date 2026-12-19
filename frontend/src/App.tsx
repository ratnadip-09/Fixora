import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { GuestRoute, ProtectedRoute } from '@/routes/ProtectedRoute';
import { ScrollToHash } from '@/routes/ScrollToHash';
import { AdminOverview, CustomerOverview, ProviderOverview } from '@/pages/dashboard/Overview';
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import Landing from '@/pages/Landing';
import NotFound from '@/pages/NotFound';
import Services from '@/pages/Services';
import ServiceDetail from '@/pages/ServiceDetail';
import ProviderDetail from '@/pages/ProviderDetail';
import CustomerProfile from '@/pages/customer/Profile';
import MyServices from '@/pages/provider/MyServices';
import ServiceForm from '@/pages/provider/ServiceForm';
import ProfileSettings from '@/pages/provider/ProfileSettings';
import Book from '@/pages/Book';
import Notifications from '@/pages/Notifications';
import MyBookings from '@/pages/customer/MyBookings';
import BookingDetails from '@/pages/customer/BookingDetails';
import { Appointments, BookingRequests } from '@/pages/provider/BookingsList';
import Availability from '@/pages/provider/Availability';
import Favorites from '@/pages/customer/Favorites';
import MyReviews from '@/pages/customer/MyReviews';
import ProviderReviews from '@/pages/provider/Reviews';
import AdminUsers from '@/pages/admin/Users';
import AdminServices from '@/pages/admin/Services';
import AdminBookings from '@/pages/admin/Bookings';
import AdminReviews from '@/pages/admin/Reviews';
import Complaints from '@/pages/admin/Complaints';
import AdminSettings from '@/pages/admin/Settings';
import Categories from '@/pages/admin/Categories';
import Verification from '@/pages/admin/Verification';

// Recharts is heavy: load the two chart pages on demand.
const Earnings = lazy(() => import('@/pages/provider/Earnings'));
const Analytics = lazy(() => import('@/pages/admin/Analytics'));
const lazyPage = (el: React.ReactNode) => <Suspense fallback={<div role="status" aria-label="Loading" className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>{el}</Suspense>;

export default function App() {
  return (
    <>
      <ScrollToHash />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          <Route path="services" element={<Services />} />
          <Route path="services/:id" element={<ServiceDetail />} />
          <Route path="providers/:id" element={<ProviderDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
          <Route element={<PublicLayout />}>
            <Route path="book/:serviceId" element={<Book />} />
          </Route>
        </Route>

        <Route element={<GuestRoute />}>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
        </Route>

        <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
          <Route path="customer" element={<DashboardLayout />}>
            <Route index element={<CustomerOverview />} />
            <Route path="profile" element={<CustomerProfile />} />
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
            <Route path="earnings" element={lazyPage(<Earnings />)} />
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
            <Route path="analytics" element={lazyPage(<Analytics />)} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}
