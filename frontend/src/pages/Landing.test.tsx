import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Landing from './Landing';

vi.mock('@/services/endpoints', () => ({
  fetchCategories: vi.fn().mockResolvedValue([{ id: '1', name: 'Plumbing', slug: 'plumbing', description: 'Pipes', imageUrl: null }]),
}));

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.search}</p>;
}

describe('Landing', () => {
  it('shows the headline, renders API categories and routes searches to /services', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/services" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Reliable Local Services, Just a Click Away.');
    expect((await screen.findAllByText('Plumbing')).length).toBeGreaterThan(0);

    await userEvent.type(screen.getByLabelText(/what service do you need/i), 'leaky tap');
    await userEvent.click(screen.getByRole('button', { name: /find services/i }));
    expect(screen.getByTestId('where')).toHaveTextContent('/services?q=leaky%20tap');
  });
});
