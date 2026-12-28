import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';
import { getErrorMessage } from '@/services/api';
import { verifyEmail } from '@/services/endpoints';
import { AuthShell } from './AuthShell';

export default function VerifyEmail() {
  const token = new URLSearchParams(useLocation().hash.slice(1)).get('token');
  const { user, refreshUser } = useAuth();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState(token ? '' : 'This verification link is incomplete.');

  // A button, not automatic: email scanners that open links must not verify an address by themselves.
  const confirm = async () => {
    setState('busy');
    setError('');
    try {
      await verifyEmail(token!);
      setState('done');
      if (user) await refreshUser().catch(() => undefined); // removes the reminder banner
    } catch (err) {
      setError(getErrorMessage(err));
      setState('idle');
    }
  };

  return (
    <AuthShell
      title="Verify your email"
      subtitle="Confirm that this address belongs to you."
      footer={
        <Link to={user ? '/' : '/login'} className="font-semibold text-primary hover:underline">
          {user ? 'Go to Fixora' : 'Sign in'}
        </Link>
      }
    >
      {state === 'done' ? (
        <p role="status" className="text-sm">
          Your email is verified. Thank you.
        </p>
      ) : (
        <div className="space-y-4">
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          {token && (
            <Button size="lg" className="w-full" onClick={confirm} loading={state === 'busy'}>
              Confirm my email
            </Button>
          )}
        </div>
      )}
    </AuthShell>
  );
}
