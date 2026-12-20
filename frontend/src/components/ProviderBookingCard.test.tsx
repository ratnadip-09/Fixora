import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Booking } from '@/types';
import { ProviderBookingCard } from './ProviderBookingCard';

const api = vi.hoisted(() => ({ action: vi.fn() }));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ notify: vi.fn() }) }));
vi.mock('@/services/endpoints', () => ({ bookingAction: api.action }));

const booking = (over: Partial<Booking> = {}): Booking => ({
  id: 'b1', status: 'PENDING', startsAt: '2030-01-07T04:30:00.000Z', endsAt: '2030-01-07T05:30:00.000Z', notes: 'Kitchen tap', estimatedPrice: 499, finalPrice: null,
  cancelReason: null, cancelledByRole: null, createdAt: '2030-01-01T00:00:00Z', serviceCity: 'Imphal', serviceAddress: null, hasReview: false,
  service: { id: 's', title: 'Leak repair', priceUnit: 'FIXED', durationMinutes: 60, category: { name: 'Plumbing' } },
  provider: { id: 'p', businessName: 'Asha', timeZone: 'Asia/Kolkata' }, customer: { name: 'Ravi', phone: null }, ...over,
});
const renderCard = (b: Booking) =>
  render(<QueryClientProvider client={new QueryClient()}><ul><ProviderBookingCard b={b} /></ul></QueryClientProvider>);

beforeEach(() => { vi.clearAllMocks(); api.action.mockResolvedValue({}); });

describe('ProviderBookingCard', () => {
  it('hides the street address while pending and accepts with one click', async () => {
    renderCard(booking());
    expect(screen.getByText(/full address shared after you accept/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(api.action).toHaveBeenCalledWith('b1', { action: 'accept' });
  });

  it('shows address and phone once accepted, and requires a reason to cancel', async () => {
    renderCard(booking({ status: 'ACCEPTED', serviceAddress: '12 Palace Road, Imphal', customer: { name: 'Ravi', phone: '+911111111111' } }));
    expect(screen.getByText('12 Palace Road, Imphal')).toBeInTheDocument();
    expect(screen.getByText('+911111111111')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const confirm = screen.getByRole('button', { name: 'Cancel booking' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/reason for the customer/i), 'Emergency');
    await userEvent.click(confirm);
    expect(api.action).toHaveBeenCalledWith('b1', { action: 'cancel', reason: 'Emergency' });
  });

  it('completes an in-progress job with an optional final price', async () => {
    renderCard(booking({ status: 'IN_PROGRESS' }));
    await userEvent.click(screen.getByRole('button', { name: 'Complete job' }));
    await userEvent.type(screen.getByLabelText(/final price/i), '650');
    await userEvent.click(screen.getByRole('button', { name: 'Mark completed' }));
    expect(api.action).toHaveBeenCalledWith('b1', { action: 'complete', finalPrice: 650 });
  });
});
