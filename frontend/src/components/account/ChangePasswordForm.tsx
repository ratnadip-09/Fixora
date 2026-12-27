import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage, getFieldErrors, setAccessToken } from '@/services/api';
import { changePassword } from '@/services/endpoints';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(8, 'Use at least 8 characters').max(72).regex(/[a-z]/, 'Include a lowercase letter').regex(/[A-Z]/, 'Include an uppercase letter').regex(/[0-9]/, 'Include a number'),
    confirm: z.string(),
  })
  .refine((d) => d.newPassword === d.confirm, { path: ['confirm'], message: 'Passwords don’t match' })
  .refine((d) => d.currentPassword !== d.newPassword, { path: ['newPassword'], message: 'Choose a password different from your current one' });
type Values = z.infer<typeof schema>;

export function ChangePasswordForm() {
  const { refreshUser } = useAuth();
  const { notify } = useToast();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (v: Values) => {
    try {
      const res = await changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword });
      setAccessToken(res.accessToken); // this device stays signed in; all others are signed out
      await refreshUser();
      reset();
      notify('success', 'Password changed. Other devices have been signed out.');
    } catch (e) {
      const f = getFieldErrors(e);
      if (f.currentPassword) setError('currentPassword', { message: f.currentPassword });
      else if (f.newPassword) setError('newPassword', { message: f.newPassword });
      else setError('root', { message: getErrorMessage(e) });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-xl space-y-4 rounded-xl border border-line bg-white p-6" aria-labelledby="pw-title">
      <div>
        <h2 id="pw-title" className="text-lg font-bold">Change password</h2>
        <p className="text-sm text-ink-muted">Changing your password signs you out everywhere else.</p>
      </div>
      {errors.root && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errors.root.message}</p>}
      <Input label="Current password" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
      <Input label="New password" type="password" autoComplete="new-password" hint="At least 8 characters with upper- and lowercase letters and a number." error={errors.newPassword?.message} {...register('newPassword')} />
      <Input label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
      <Button type="submit" loading={isSubmitting}>Update password</Button>
    </form>
  );
}
