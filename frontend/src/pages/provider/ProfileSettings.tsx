import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LocateFixed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage, getFieldErrors } from '@/services/api';
import { fetchMyProfile, updateMyProfile } from '@/services/endpoints';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { Textarea } from '@/components/ui/Field';
import { ImageUploader } from '@/components/uploads/ImageUploader';
import { Input } from '@/components/ui/Input';
import { PageHeading } from '@/components/ui/PageHeading';
import { ChangePasswordForm } from '@/components/account/ChangePasswordForm';
import { AccountForm } from '../customer/AccountForm';
import { queryKeys } from '@/services/queryKeys';

const validZone = (tz: string) => { try { new Intl.DateTimeFormat(undefined, { timeZone: tz }); return true; } catch { return false; } };
const zones: string[] = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];

// Numbers are kept as strings in the form so empty fields stay empty.
const intStr = (min: number, max: number, msg: string) =>
  z.string().refine((s) => s === '' || (/^\d+$/.test(s) && +s >= min && +s <= max), msg);
const coord = (lim: number, msg: string) => z.string().refine((s) => s === '' || (!isNaN(+s) && Math.abs(+s) <= lim), msg);

const schema = z
  .object({
    businessName: z.string().trim().min(2, 'Enter your business name').max(100),
    bio: z.string().trim().max(1500, 'Keep it under 1500 characters'),
    experienceYears: intStr(0, 70, 'Enter 0–70'),
    city: z.string().trim().max(80),
    latitude: coord(90, 'Latitude must be between -90 and 90'),
    longitude: coord(180, 'Longitude must be between -180 and 180'),
    serviceRadiusKm: intStr(1, 200, 'Enter 1–200'),
    timeZone: z.string().refine(validZone, 'Choose a valid time zone, e.g. Asia/Kolkata'),
  })
  .refine((d) => (d.latitude === '') === (d.longitude === ''), { path: ['longitude'], message: 'Enter both latitude and longitude' });
type Values = z.infer<typeof schema>;

export default function ProfileSettings() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { notify } = useToast();
  const { data, error } = useQuery({ queryKey: queryKeys.myProfile, queryFn: fetchMyProfile });
  const [portfolio, setPortfolio] = useState<string[]>([]);
  const { register, handleSubmit, reset, setValue, setError, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!data) return;
    setPortfolio(data.portfolioImages);
    reset({
      businessName: data.businessName, bio: data.bio ?? '', experienceYears: String(data.experienceYears), city: data.city ?? '',
      latitude: data.latitude?.toString() ?? '', longitude: data.longitude?.toString() ?? '', serviceRadiusKm: String(data.serviceRadiusKm), timeZone: data.timeZone,
    });
  }, [data, reset]);

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => { setValue('latitude', p.coords.latitude.toFixed(5)); setValue('longitude', p.coords.longitude.toFixed(5)); },
      () => notify('error', 'We couldn’t get your location. Enter the coordinates manually or allow access.'),
    );

  const onSubmit = async (v: Values) => {
    try {
      await updateMyProfile({
        businessName: v.businessName, bio: v.bio, city: v.city,
        experienceYears: v.experienceYears === '' ? undefined : +v.experienceYears,
        serviceRadiusKm: v.serviceRadiusKm === '' ? undefined : +v.serviceRadiusKm,
        ...(v.latitude !== '' ? { latitude: +v.latitude, longitude: +v.longitude } : {}),
        timeZone: v.timeZone, portfolioImages: portfolio,
      });
      await qc.invalidateQueries({ queryKey: queryKeys.myProfile });
      notify('success', 'Business profile saved.');
    } catch (e) {
      const f = getFieldErrors(e);
      const keys = Object.keys(f);
      if (keys.length) keys.forEach((k) => setError(k as keyof Values, { message: f[k] }));
      else notify('error', getErrorMessage(e));
    }
  };

  if (error) return <ErrorState message={getErrorMessage(error)} />;

  return (
    <>
      <PageHeading title="Profile settings" subtitle="Customers see this on your public page. Your location lets nearby customers find you." />
      <div className="space-y-6">
        <AccountForm />
        <form onSubmit={handleSubmit(onSubmit)} className="max-w-xl space-y-4 rounded-xl border border-line bg-white p-6" noValidate>
          <h2 className="text-lg font-bold">Business profile</h2>
          {user?.providerProfile?.verificationStatus !== 'VERIFIED' && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Your profile is not public until an administrator verifies it.</p>
          )}
          <Input label="Business or professional name" error={errors.businessName?.message} {...register('businessName')} />
          <Textarea label="About you" hint="Experience, specialities and how you work." error={errors.bio?.message} {...register('bio')} />
          <Input label="Years of experience" type="number" min={0} error={errors.experienceYears?.message} {...register('experienceYears')} />
          <Input label="City" error={errors.city?.message} {...register('city')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Latitude" inputMode="decimal" error={errors.latitude?.message} {...register('latitude')} />
            <Input label="Longitude" inputMode="decimal" error={errors.longitude?.message} {...register('longitude')} />
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={locate}><LocateFixed className="h-4 w-4" aria-hidden />Use my current location</Button>
          <Input label="Service radius (km)" type="number" min={1} hint="How far you’re willing to travel." error={errors.serviceRadiusKm?.message} {...register('serviceRadiusKm')} />
          <div>
            <Input label="Business time zone" list="zones" hint="Your availability hours are interpreted in this zone." error={errors.timeZone?.message} {...register('timeZone')} />
            <datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
          </div>
          <ImageUploader label="Work portfolio (up to 8 images)" folder="portfolio" value={portfolio} onChange={setPortfolio} max={8} />
          <Button type="submit" loading={isSubmitting}>Save profile</Button>
        </form>
        <ChangePasswordForm />
      </div>
    </>
  );
}
