import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Briefcase, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage, getFieldErrors } from '@/services/api';
import { homeFor } from '@/utils/roles';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthShell } from './AuthShell';

// Mirrors the backend rules; the backend remains the source of truth.
const schema = z
  .object({
    role: z.enum(['CUSTOMER', 'PROVIDER']),
    name: z.string().trim().min(2, 'Enter your full name').max(80),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z.string().trim().regex(/^(\+?[0-9\s-]{7,15})?$/, 'Enter a valid phone number').optional(),
    businessName: z.string().trim().max(100).optional(),
    password: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[0-9]/, 'Include a number'),
  })
  .refine((d) => d.role !== 'PROVIDER' || (d.businessName?.length ?? 0) >= 2, {
    path: ['businessName'],
    message: 'Enter your business or professional name',
  });
type Values = z.infer<typeof schema>;

const roles = [
  { value: 'CUSTOMER', label: 'I need a service', icon: User },
  { value: 'PROVIDER', label: 'I offer services', icon: Briefcase },
] as const;

export default function Register() {
  const { register: signUp } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { role: params.get('role') === 'provider' ? 'PROVIDER' : 'CUSTOMER' },
  });
  const role = watch('role');

  const onSubmit = async (v: Values) => {
    try {
      const user = await signUp({ ...v, phone: v.phone || undefined, businessName: v.role === 'PROVIDER' ? v.businessName : undefined });
      notify('success', 'Account created. Welcome to Fixora!');
      navigate(homeFor(user.role), { replace: true });
    } catch (err) {
      const fields = getFieldErrors(err);
      const known = Object.keys(fields).filter((k) => k in schema.shape);
      if (known.length) known.forEach((k) => setError(k as keyof Values, { message: fields[k] }));
      else setError('root', { message: getErrorMessage(err) });
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Book trusted local professionals, or start receiving jobs."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {errors.root && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </div>
        )}
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink-soft">I want to</legend>
          <div className="grid grid-cols-2 gap-3">
            {roles.map(({ value, label, icon: Icon }) => (
              <label
                key={value}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                  role === value ? 'border-primary bg-primary-50 text-primary-700' : 'border-line text-ink-soft hover:bg-slate-50',
                )}
              >
                <input type="radio" value={value} className="sr-only" {...register('role')} />
                <Icon className="h-4 w-4" aria-hidden /> {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Input label="Full name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        {role === 'PROVIDER' && (
          <Input label="Business or professional name" hint="Shown on your public profile." error={errors.businessName?.message} {...register('businessName')} />
        )}
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input label="Phone (optional)" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters with upper- and lowercase letters and a number."
          error={errors.password?.message}
          {...register('password')}
        />
        <p className="text-xs text-ink-muted">By creating an account you agree to our <Link to="/terms" className="font-semibold text-primary hover:underline">Terms</Link> and <Link to="/privacy" className="font-semibold text-primary hover:underline">Privacy Policy</Link>.</p>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthShell>
  );
}
