import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from './ProtectedRoute';

const auth = vi.hoisted(() => ({ value: { user: null as null | { role: string }, loading: false } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.value }));

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/customer" element={<p>customer home</p>} />
        <Route element={<ProtectedRoute roles={['ADMIN']} />}>
          <Route path="/admin" element={<p>admin home</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe('ProtectedRoute', () => {
  it('sends guests to login', () => {
    auth.value = { user: null, loading: false };
    renderAt('/admin');
    expect(screen.getByText('login page')).toBeInTheDocument();
  });
  it('sends the wrong role to its own dashboard', () => {
    auth.value = { user: { role: 'CUSTOMER' }, loading: false };
    renderAt('/admin');
    expect(screen.getByText('customer home')).toBeInTheDocument();
  });
  it('lets the right role in', () => {
    auth.value = { user: { role: 'ADMIN' }, loading: false };
    renderAt('/admin');
    expect(screen.getByText('admin home')).toBeInTheDocument();
  });
});
