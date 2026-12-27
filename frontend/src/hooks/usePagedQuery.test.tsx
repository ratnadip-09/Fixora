import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Favorites from '@/pages/customer/Favorites';

const server = vi.hoisted(() => ({ names: [] as string[] }));

vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ notify: vi.fn() }) }));
vi.mock('@/services/endpoints', () => ({
  fetchFavoritesPage: async (page: number) => ({
    items: server.names.slice((page - 1) * 2, page * 2).map((name) => ({
      id: name,
      businessName: name,
      city: null,
      ratingAvg: 0,
      ratingCount: 0,
      _count: { services: 1 },
    })),
    total: server.names.length,
    page,
    pageSize: 2,
    pages: Math.max(1, Math.ceil(server.names.length / 2)),
  }),
  removeFavorite: async (id: string) => void (server.names = server.names.filter((n) => n !== id)),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('paged lists', () => {
  it('moves between pages and steps back when the last page empties', async () => {
    server.names = ['Alpha', 'Bravo', 'Charlie'];
    render(<Favorites />, { wrapper });
    const user = userEvent.setup();

    await screen.findByText('Alpha');
    expect(screen.queryByText('Charlie')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Charlie');

    await user.click(screen.getByRole('button', { name: 'Remove Charlie from favorites' }));
    await screen.findByText('Alpha');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Next' })).toBeNull());
  });
});
