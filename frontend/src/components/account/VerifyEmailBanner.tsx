import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { resendVerification } from '@/services/endpoints';

/** A reminder only: nothing is blocked for unverified accounts. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  const resend = async () => {
    setBusy(true);
    try {
      await resendVerification();
      notify('success', 'Verification email sent. Check your inbox and spam folder.');
    } catch (err) {
      notify('error', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:px-6">
      <p className="min-w-0 break-words">
        Please verify your email address (<strong>{email}</strong>).
      </p>
      <Button variant="secondary" size="sm" onClick={resend} loading={busy}>
        Resend email
      </Button>
    </div>
  );
}
