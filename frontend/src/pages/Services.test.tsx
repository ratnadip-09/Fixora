import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Services from './Services';

const api = vi.hoisted(() => ({ search: vi.fn() }));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ notify: vi.fn() }) }));
vi.mock('@/services/endpoints', () => ({
  fetchCategories: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Plumbing', slug: 'plumbing', description: '', imageUrl: null }]),
  searchServices: api.search,
}));

const renderPage = (url: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}><Services /></MemoryRouter>
    </QueryClientProvider>,
  );

describe('Services search page', () => {
  it('passes URL filters to the API and renders results with prices', async () => {
    api.search.mockResolvedValue({
      total: 1, page: 1, pageSize: 12,
      items: [{ id: 's1', title: 'Leak repair', description: 'Fix taps', basePrice: 499, priceUnit: 'FIXED', durationMinutes: 60, distanceKm: null,
        category: { id: 'c1', name: 'Plumbing', slug: 'plumbing' },
        provider: { id: 'p1', businessName: 'Asha Plumbing', city: 'Imphal', serviceRadiusKm: 10, ratingAvg: 4.5, ratingCount: 2, user: { avatarUrl: null } } }],
    });
    renderPage('/services?q=leak&maxPrice=800');
    expect(await screen.findByText('Leak repair')).toBeInTheDocument();
    expect(screen.getByText('Asha Plumbing')).toBeInTheDocument();
    expect(screen.getByText('1 service found')).toBeInTheDocument();
    expect(api.search).toHaveBeenCalledWith({ q: 'leak', maxPrice: '800' });
  });

  it('shows an empty state when nothing matches', async () => {
    api.search.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 12 });
    renderPage('/services?q=zzz');
    expect(await screen.findByText('No services match your search')).toBeInTheDocument();
  });

  it('shows a retryable error when the API fails', async () => {
    api.search.mockRejectedValue(new Error('boom'));
    renderPage('/services');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
