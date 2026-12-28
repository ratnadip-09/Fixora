import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestPasswordReset, resetPassword } from '@/services/endpoints';
import ForgotPassword from './ForgotPassword';
import ResetPassword from './ResetPassword';

vi.mock('@/services/endpoints', () => ({ requestPasswordReset: vi.fn(), resetPassword: vi.fn() }));

const show = (ui: React.ReactNode, url: string) => render(<MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter>);
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => vi.clearAllMocks());

describe('password reset pages', () => {
  it('sends the email and shows the server reply', async () => {
    vi.mocked(requestPasswordReset).mockResolvedValue({ message: 'If an account exists, a link is on its way.' });
    show(<ForgotPassword />, '/forgot-password');
    type('Email', 'asha@example.com');
    click('Send reset link');
    expect(await screen.findByText(/a link is on its way/)).toBeInTheDocument();
    expect(requestPasswordReset).toHaveBeenCalledWith('asha@example.com');
  });

  it('submits the token from the link with the new password', async () => {
    vi.mocked(resetPassword).mockResolvedValue(undefined);
    show(<ResetPassword />, '/reset-password#token=abc.def.ghi');
    type('New password', 'NewSecret123');
    type('Confirm new password', 'NewSecret123');
    click('Change password');
    expect(await screen.findByRole('link', { name: 'Sign in with your new password' })).toBeInTheDocument();
    expect(resetPassword).toHaveBeenCalledWith({ token: 'abc.def.ghi', newPassword: 'NewSecret123' });
  });

  it('does not submit when the passwords differ', async () => {
    show(<ResetPassword />, '/reset-password#token=abc');
    type('New password', 'NewSecret123');
    type('Confirm new password', 'Different123');
    click('Change password');
    expect(await screen.findByText('Passwords don’t match')).toBeInTheDocument();
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it('explains a link without a token', () => {
    show(<ResetPassword />, '/reset-password');
    expect(screen.getByRole('alert')).toHaveTextContent('incomplete');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
