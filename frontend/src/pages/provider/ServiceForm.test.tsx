import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ServiceForm from './ServiceForm';

const server = vi.hoisted(() => ({ title: 'Old title' }));

vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ notify: vi.fn() }) }));
vi.mock('@/services/endpoints', () => ({
  fetchCategories: async () => [{ id: '11111111-1111-4111-8111-111111111111', name: 'Plumbing' }],
  fetchMyService: async () => ({
    id: 's1',
    categoryId: '11111111-1111-4111-8111-111111111111',
    title: server.title,
    description: 'Fixes leaking taps.',
    basePrice: 100,
    priceUnit: 'FIXED',
    durationMinutes: 60,
  }),
  updateService: async (_id: string, v: { title: string }) => void (server.title = v.title),
  createService: vi.fn(),
}));

describe('editing a service', () => {
  it('shows the saved values when the form is opened again', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/provider/services/s1/edit']}>
          <Routes>
            <Route path="/provider/services/:id/edit" element={<ServiceForm />} />
            <Route path="/provider/services" element={<Link to="/provider/services/s1/edit">Edit again</Link>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const user = userEvent.setup();
    const title = await screen.findByDisplayValue('Old title');
    await user.clear(title);
    await user.type(title, 'New title');
    await user.click(screen.getByRole('button', { name: /save|update|add/i }));
    await user.click(await screen.findByRole('link', { name: 'Edit again' }));
    expect(await screen.findByDisplayValue('New title')).toBeTruthy();
  });
});
