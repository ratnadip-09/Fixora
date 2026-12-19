import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Book from './Book';

const api = vi.hoisted(() => ({ createBooking: vi.fn(), fetchSlots: vi.fn(), notify: vi.fn() }));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ notify: api.notify }) }));
vi.mock('@/services/endpoints', () => ({
  fetchService: vi.fn().mockResolvedValue({
    id: 's1', title: 'Leak repair', description: 'd', basePrice: 600, priceUnit: 'HOURLY', durationMinutes: 90,
    category: { id: 'c', name: 'Plumbing', slug: 'plumbing' }, distanceKm: null,
    provider: { id: 'p1', businessName: 'Asha Plumbing', city: 'Imphal', serviceRadiusKm: 10, ratingAvg: 0, ratingCount: 0, user: { avatarUrl: null } },
  }),
  fetchSlots: api.fetchSlots,
  createBooking: api.createBooking,
}));

const SLOT = '2030-01-07T04:30:00.000Z';
const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/book/s1']}>
        <Routes>
          <Route path="/book/:serviceId" element={<Book />} />
          <Route path="/customer/bookings/:id" element={<p>booking created</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

async function fillAndPick() {
  fireEvent.change(await screen.findByLabelText('Date'), { target: { value: '2030-01-07' } });
  await userEvent.click((await screen.findAllByRole('radio'))[0]);
  await userEvent.type(screen.getByLabelText('Street address'), '12 Palace Road');
  await userEvent.type(screen.getByLabelText('City'), 'Imphal');
}

beforeEach(() => {
  vi.clearAllMocks();
  api.fetchSlots.mockResolvedValue({ date: '2030-01-07', timeZone: 'Asia/Kolkata', durationMinutes: 90, slots: [SLOT] });
});

describe('Book page', () => {
  it('estimates hourly prices, disables submit until a slot is chosen, then books', async () => {
    api.createBooking.mockResolvedValue({ id: 'b1' });
    renderPage();
    const submit = await screen.findByRole('button', { name: /request booking/i });
    expect(submit).toBeDisabled();
    expect(screen.getByText(/900/)).toBeInTheDocument(); // 600/h × 1.5h

    await fillAndPick();
    await userEvent.click(submit);
    await screen.findByText('booking created');
    expect(api.createBooking).toHaveBeenCalledWith(expect.objectContaining({ serviceId: 's1', startsAt: SLOT, address: expect.objectContaining({ line1: '12 Palace Road', city: 'Imphal' }) }));
  });

  it('shows field errors without calling the API', async () => {
    renderPage();
    fireEvent.change(await screen.findByLabelText('Date'), { target: { value: '2030-01-07' } });
    await userEvent.click((await screen.findAllByRole('radio'))[0]);
    await userEvent.click(screen.getByRole('button', { name: /request booking/i }));
    expect(await screen.findByText('Enter the street address')).toBeInTheDocument();
    expect(api.createBooking).not.toHaveBeenCalled();
  });

  it('handles a slot that was taken meanwhile: clears the choice and refreshes slots', async () => {
    api.createBooking.mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { error: { code: 'SLOT_UNAVAILABLE', message: 'taken' } } } });
    renderPage();
    await fillAndPick();
    await userEvent.click(screen.getByRole('button', { name: /request booking/i }));
    await waitFor(() => expect(api.notify).toHaveBeenCalledWith('error', expect.stringMatching(/just taken/i)));
    expect(screen.getByRole('button', { name: /request booking/i })).toBeDisabled();
    expect(api.fetchSlots.mock.calls.length).toBeGreaterThan(1);
  });
});
