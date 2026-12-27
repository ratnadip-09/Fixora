import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { CalendarDays, Clock } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage, getFieldErrors } from '@/services/api';
import { createBooking, fetchService, fetchSlots } from '@/services/endpoints';
import { cn } from '@/utils/cn';
import { formatDateTime, formatDuration, formatPrice, formatTime, todayInputValue } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

const schema = z.object({
  line1: z.string().trim().min(3, 'Enter the street address').max(200),
  line2: z.string().trim().max(200),
  city: z.string().trim().min(2, 'Enter the city').max(80),
  state: z.string().trim().max(80),
  postalCode: z.string().trim().max(12),
  notes: z.string().trim().max(1000, 'Keep notes under 1000 characters'),
});
type Values = z.infer<typeof schema>;

export default function Book() {
  const { serviceId = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { notify } = useToast();
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');

  const service = useQuery({ queryKey: queryKeys.service(serviceId), queryFn: () => fetchService(serviceId), retry: false });
  const slots = useQuery({ queryKey: queryKeys.slots(serviceId, date), queryFn: () => fetchSlots(serviceId, date), enabled: !!date });
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });

  if (service.isLoading) return <div className="container-page space-y-4 py-12"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64" /></div>;
  if (service.error || !service.data) return <div className="container-page py-12"><ErrorState message={getErrorMessage(service.error, 'This service isn’t available for booking.')} /></div>;
  const s = service.data;
  const tz = slots.data?.timeZone;
  const estimate = s.priceUnit === 'HOURLY' ? Math.round(s.basePrice * (s.durationMinutes / 60) * 100) / 100 : s.basePrice;

  const onSubmit = async (v: Values) => {
    if (!slot) return notify('error', 'Choose a date and time first.');
    try {
      const b = await createBooking({
        serviceId, startsAt: slot, notes: v.notes || undefined,
        address: { line1: v.line1, line2: v.line2 || undefined, city: v.city, state: v.state || undefined, postalCode: v.postalCode || undefined },
      });
      await qc.invalidateQueries({ queryKey: queryKeys.bookings.all });
      notify('success', 'Request sent. You’ll be notified when the provider responds.');
      navigate(`/customer/bookings/${b.id}`);
    } catch (e) {
      const code = (e as { response?: { data?: { error?: { code?: string } } } }).response?.data?.error?.code;
      if (code === 'SLOT_UNAVAILABLE') {
        setSlot('');
        slots.refetch();
        return notify('error', 'That slot was just taken. Please choose another time.');
      }
      const f = getFieldErrors(e);
      const keys = Object.keys(f).map((k) => k.replace('address.', ''));
      if (keys.length) Object.entries(f).forEach(([k, m]) => setError(k.replace('address.', '') as keyof Values, { message: m }));
      else notify('error', getErrorMessage(e));
    }
  };

  return (
    <div className="container-page py-10">
      <Link to={`/services/${s.id}`} className="text-sm font-semibold text-primary hover:underline">Back to service</Link>
      <h1 className="mt-2 text-3xl font-extrabold">Book {s.title}</h1>
      <p className="text-ink-muted">with {s.provider.businessName}</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-8">
          <section className="rounded-xl border border-line bg-white p-6" aria-labelledby="when">
            <h2 id="when" className="flex items-center gap-2 text-lg font-bold"><CalendarDays className="h-5 w-5 text-primary" aria-hidden />1. Choose a date and time</h2>
            <div className="mt-4 max-w-xs">
              <Input label="Date" type="date" min={todayInputValue()} max={todayInputValue(60)} value={date} onChange={(e) => { setDate(e.target.value); setSlot(''); }} />
            </div>
            <div className="mt-5" aria-live="polite">
              {!date ? <p className="text-sm text-ink-muted">Pick a date to see available times.</p>
                : slots.isLoading ? <div className="flex flex-wrap gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 w-24" />)}</div>
                : slots.error ? <ErrorState message={getErrorMessage(slots.error)} onRetry={() => slots.refetch()} />
                : slots.data && slots.data.slots.length === 0 ? <p className="text-sm text-ink-muted">No times are available on this date. Try another day.</p>
                : (
                  <>
                    <p className="mb-2 flex items-center gap-1.5 text-xs text-ink-muted"><Clock className="h-3.5 w-3.5" aria-hidden />Times shown in the provider’s time zone ({tz})</p>
                    <div role="radiogroup" aria-label="Available times" className="flex flex-wrap gap-2">
                      {slots.data?.slots.map((iso) => (
                        <button key={iso} type="button" role="radio" aria-checked={slot === iso} onClick={() => setSlot(iso)}
                          className={cn('h-10 rounded-lg border px-4 text-sm font-medium', slot === iso ? 'border-primary bg-primary text-white' : 'border-line bg-white hover:border-primary')}>
                          {formatTime(iso, tz!)}
                        </button>
                      ))}
                    </div>
                  </>
                )}
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-line bg-white p-6" aria-labelledby="where">
            <h2 id="where" className="text-lg font-bold">2. Where should they come?</h2>
            <Input label="Street address" autoComplete="address-line1" error={errors.line1?.message} {...register('line1')} />
            <Input label="Apartment, landmark (optional)" autoComplete="address-line2" error={errors.line2?.message} {...register('line2')} />
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="City" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
              <Input label="State (optional)" autoComplete="address-level1" error={errors.state?.message} {...register('state')} />
              <Input label="Postal code (optional)" autoComplete="postal-code" error={errors.postalCode?.message} {...register('postalCode')} />
            </div>
            <Textarea label="Additional requirements (optional)" hint="Describe the problem or anything the provider should bring." error={errors.notes?.message} {...register('notes')} />
            <p className="text-xs text-ink-muted">Your full address is only shared with the provider after they accept.</p>
          </section>
        </div>

        <aside className="self-start rounded-xl border border-line bg-white p-6 shadow-lift lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">Summary</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="text-ink-muted">Service</dt><dd className="font-semibold">{s.title}</dd></div>
            <div><dt className="text-ink-muted">When</dt><dd className="font-semibold">{slot && tz ? formatDateTime(slot, tz) : 'Not chosen yet'}</dd></div>
            <div><dt className="text-ink-muted">Duration</dt><dd className="font-semibold">{formatDuration(s.durationMinutes)}</dd></div>
            <div className="border-t border-line pt-3">
              <dt className="text-ink-muted">Estimated price</dt>
              <dd className="font-display text-2xl font-extrabold">{formatPrice(estimate)}</dd>
              <dd className="text-xs text-ink-muted">{s.priceUnit === 'HOURLY' ? `${formatPrice(s.basePrice)} per hour × ${formatDuration(s.durationMinutes)}. ` : ''}The provider may confirm a final price when the job is done.</dd>
            </div>
          </dl>
          <Button type="submit" size="lg" className="mt-6 w-full" loading={isSubmitting} disabled={!slot}>Request booking</Button>
          <p className="mt-3 text-xs text-ink-muted">You won’t be charged now. The provider must accept your request.</p>
        </aside>
      </form>
    </div>
  );
}
