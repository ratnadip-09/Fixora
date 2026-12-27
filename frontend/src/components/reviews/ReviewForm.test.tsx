import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ComplaintForm } from '@/components/support/ComplaintForm';
import { ReviewForm } from './ReviewForm';

const api = vi.hoisted(() => ({ createReview: vi.fn(), createComplaint: vi.fn(), notify: vi.fn() }));
vi.mock('@/contexts/ToastContext', () => ({ useToast: () => ({ notify: api.notify }) }));
vi.mock('@/services/endpoints', () => ({ createReview: api.createReview, createComplaint: api.createComplaint }));

const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
beforeEach(() => vi.clearAllMocks());

describe('ReviewForm', () => {
  it('requires a star rating before submitting', async () => {
    wrap(<ReviewForm bookingId="b1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Post review' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a star rating');
    expect(api.createReview).not.toHaveBeenCalled();
  });

  it('posts the chosen rating and comment', async () => {
    api.createReview.mockResolvedValue({});
    wrap(<ReviewForm bookingId="b1" />);
    await userEvent.click(screen.getByRole('radio', { name: '4 stars' }));
    await userEvent.type(screen.getByLabelText(/your review/i), 'Quick and tidy');
    await userEvent.click(screen.getByRole('button', { name: 'Post review' }));
    expect(api.createReview).toHaveBeenCalledWith({ bookingId: 'b1', rating: 4, comment: 'Quick and tidy' });
  });

  it('shows the server’s message when the booking can’t be reviewed', async () => {
    api.createReview.mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { error: { message: 'You have already reviewed this booking' } } } });
    wrap(<ReviewForm bookingId="b1" />);
    await userEvent.click(screen.getByRole('radio', { name: '5 stars' }));
    await userEvent.click(screen.getByRole('button', { name: 'Post review' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already reviewed');
  });
});

describe('ComplaintForm', () => {
  it('stays disabled until the report is detailed enough, then sends it', async () => {
    api.createComplaint.mockResolvedValue({});
    wrap(<ComplaintForm bookingId="b1" />);
    await userEvent.click(screen.getByRole('button', { name: 'Report a problem' }));
    const send = screen.getByRole('button', { name: 'Send report' });
    expect(send).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Subject'), 'No show');
    await userEvent.type(screen.getByLabelText('What happened?'), 'The provider never arrived.');
    expect(send).toBeEnabled();
    await userEvent.click(send);
    expect(api.createComplaint).toHaveBeenCalledWith({ bookingId: 'b1', subject: 'No show', description: 'The provider never arrived.' });
  });
});
