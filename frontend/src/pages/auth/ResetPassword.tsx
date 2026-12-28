import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getErrorMessage, getFieldErrors } from '@/services/api';
import { resetPassword } from '@/services/endpoints';
import { newPasswordSchema, PASSWORD_HINT } from '@/utils/password';
import { AuthShell } from './AuthShell';

const schema = z
  .object({ newPassword: newPasswordSchema, confirm: z.string() })
  .refine((d) => d.newPassword === d.confirm, { path: ['confirm'], message: 'Passwords don’t match' });
type Values = z.infer<typeof schema>;

export default function ResetPassword() {
  // The emailed link carries the token after "#", so it never reaches a web server.
  const token = new URLSearchParams(useLocation().hash.slice(1)).get('token');
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async ({ newPassword }: Values) => {
    try {
      await resetPassword({ token: token!, newPassword });
      setDone(true);
    } catch (err) {
      const fields = getFieldErrors(err);
      if (fields.newPassword) setError('newPassword', { message: fields.newPassword });
      else setError('root', { message: getErrorMessage(err) });
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="This signs you out on all your devices."
      footer={
        <Link to="/forgot-password" className="font-semibold text-primary hover:underline">
          Request a new link
        </Link>
      }
    >
      {done ? (
        <div role="status" className="space-y-3 text-sm">
          <p>Your password has been changed.</p>
          {/* A full page load on purpose: it drops any session this browser still holds in memory. */}
          <a href="/login" className="font-semibold text-primary hover:underline">
            Sign in with your new password
          </a>
        </div>
      ) : !token ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          This reset link is incomplete. Request a new one.
        </p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errors.root && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errors.root.message}
            </div>
          )}
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            hint={PASSWORD_HINT}
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            error={errors.confirm?.message}
            {...register('confirm')}
          />
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Change password
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
