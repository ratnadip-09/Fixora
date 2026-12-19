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

export default function App() {
  return (
    <>
      <ScrollToHash />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          <Route path="services" element={<Services />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route element={<GuestRoute />}>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
        </Route>

        <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
          <Route path="customer" element={<DashboardLayout />}>
            <Route index element={<CustomerOverview />} />
            <Route path="*" element={<Navigate to="/customer" replace />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute roles={['PROVIDER']} />}>
          <Route path="provider" element={<DashboardLayout />}>
            <Route index element={<ProviderOverview />} />
            <Route path="*" element={<Navigate to="/provider" replace />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute roles={['ADMIN']} />}>
          <Route path="admin" element={<DashboardLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}
