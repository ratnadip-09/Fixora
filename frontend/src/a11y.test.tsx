import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ChangePasswordForm } from '@/components/account/ChangePasswordForm';
import { ReviewForm } from '@/components/reviews/ReviewForm';
import ForgotPassword from '@/pages/auth/ForgotPassword';
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import ResetPassword from '@/pages/auth/ResetPassword';
import Landing from '@/pages/Landing';
import Services from '@/pages/Services';
import { About, Contact, Faq, Privacy, Terms } from '@/pages/StaticPages';

expect.extend(toHaveNoViolations);

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, loading: false, login: vi.fn(), register: vi.fn(), refreshUser: vi.fn() }) }));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ notify: vi.fn() }) }));
vi.mock('@/services/endpoints', () => ({
  fetchCategories: vi.fn().mockResolvedValue([{ id: '1', name: 'Plumbing', slug: 'plumbing', description: 'Pipes', imageUrl: null }]),
  searchServices: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 12 }),
  createReview: vi.fn(), changePassword: vi.fn(),
}));

const wrap = (ui: React.ReactNode, route = '/') => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
  </QueryClientProvider>
);

// jsdom can't compute colours/layout, so contrast and layout rules are skipped here.
const check = async (ui: React.ReactNode, route?: string) => {
  const { container } = render(wrap(ui, route));
  return axe(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
};

describe('accessibility (axe)', () => {
  it.each([
    ['Landing page', <Landing />],
    ['Login', <Login />],
    ['Register', <Register />],
    ['Forgot password', <ForgotPassword />],
    ['Reset password', <ResetPassword />, '/reset-password#token=abc'],
    ['Services search', <Services />],
    ['About', <About />],
    ['Contact', <Contact />],
    ['FAQ', <Faq />],
    ['Terms', <Terms />],
    ['Privacy', <Privacy />],
    ['Review form', <ReviewForm bookingId="b1" />],
    ['Change password form', <ChangePasswordForm />],
  ])('%s has no detectable violations', async (_name, ui, route?: string) => {
    expect(await check(ui, route)).toHaveNoViolations();
  });

  it('landing page exposes one h1 and labelled landmarks', async () => {
    render(wrap(<Landing />));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('search')).toBeInTheDocument();
  });
});
