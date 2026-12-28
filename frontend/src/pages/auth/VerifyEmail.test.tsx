import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyEmail } from '@/services/endpoints';
import VerifyEmail from './VerifyEmail';

const auth = vi.hoisted(() => ({ user: { id: 'u1' }, refreshUser: vi.fn(async () => undefined) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/services/endpoints', () => ({ verifyEmail: vi.fn() }));

const show = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <VerifyEmail />
    </MemoryRouter>,
  );

beforeEach(() => vi.clearAllMocks());

describe('verify email page', () => {
  it('verifies only after the button is pressed, then refreshes the user', async () => {
    vi.mocked(verifyEmail).mockResolvedValue(undefined);
    show('/verify-email#token=abc');
    expect(verifyEmail).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm my email' }));
    expect(await screen.findByText(/Your email is verified/)).toBeInTheDocument();
    expect(verifyEmail).toHaveBeenCalledWith('abc');
    expect(auth.refreshUser).toHaveBeenCalled();
  });

  it('explains a link without a token', () => {
    show('/verify-email');
    expect(screen.getByRole('alert')).toHaveTextContent('incomplete');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
