import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { bookingAction, fetchBooking } from '@/services/endpoints';
import { cn } from '@/utils/cn';
import { formatDateTime, formatDuration, formatPrice } from '@/utils/format';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { ComplaintForm } from '@/components/support/ComplaintForm';
import { ReviewForm } from '@/components/reviews/ReviewForm';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { Textarea } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

const steps = ['PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED'] as const;
const stepLabel = { PENDING: 'Requested', ACCEPTED: 'Accepted', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' };

export default function BookingDetails() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const { notify } = useToast();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const { data: b, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.bookings.one(id), queryFn: () => fetchBooking(id), retry: false });

  const cancel = useMutation({
    mutationFn: () => bookingAction(id, { action: 'cancel', reason: reason || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.bookings.all }); setCancelling(false); notify('success', 'Booking cancelled.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (error || !b) return <ErrorState message={getErrorMessage(error, 'Booking not found.')} onRetry={() => refetch()} />;

  const tz = b.provider.timeZone;
  const reached = steps.indexOf(b.status as (typeof steps)[number]);
  const closed = b.status === 'CANCELLED' || b.status === 'REJECTED';
  const canCancel = b.status === 'PENDING' || b.status === 'ACCEPTED';

  return (
    <div className="max-w-3xl">
      <Link to="/customer/bookings" className="text-sm font-semibold text-primary hover:underline">All bookings</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{b.service.title}</h1>
        <BookingStatusBadge status={b.status} />
      </div>

      {closed ? (
        <p role="status" className="mt-5 rounded-lg bg-slate-100 px-4 py-3 text-sm text-ink-soft">
          {b.status === 'REJECTED' ? 'The provider declined this request.' : b.cancelledByRole === 'PROVIDER' ? 'The provider cancelled this booking.' : b.cancelledByRole === 'CUSTOMER' ? 'You cancelled this booking.' : 'This request expired.'}
          {b.cancelReason ? ` Reason: ${b.cancelReason}` : ''}
        </p>
      ) : (
        <ol className="mt-6 grid grid-cols-4 gap-2" aria-label="Booking progress">
          {steps.map((s, i) => (
            <li key={s} className="text-center">
              <span className={cn('mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold', i <= reached ? 'bg-primary text-white' : 'bg-slate-200 text-ink-muted')}>
                {i < reached ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <p className={cn('mt-1 text-xs', i <= reached ? 'font-semibold' : 'text-ink-muted')}>{stepLabel[s]}</p>
            </li>
          ))}
        </ol>
      )}

      <dl className="mt-8 grid gap-6 rounded-xl border border-line bg-white p-6 sm:grid-cols-2">
        <div><dt className="text-sm text-ink-muted">Provider</dt><dd className="font-semibold"><Link to={`/providers/${b.provider.id}`} className="hover:underline">{b.provider.businessName}</Link>{b.provider.phone && <span className="block text-sm font-normal text-ink-soft">{b.provider.phone}</span>}</dd></div>
        <div><dt className="text-sm text-ink-muted">When</dt><dd className="font-semibold">{formatDateTime(b.startsAt, tz)}<span className="block text-sm font-normal text-ink-soft">{formatDuration(b.service.durationMinutes)}</span></dd></div>
        <div><dt className="text-sm text-ink-muted">Service address</dt><dd className="font-semibold">{b.serviceAddress}</dd></div>
        <div><dt className="text-sm text-ink-muted">{b.finalPrice !== null ? 'Final price' : 'Estimated price'}</dt><dd className="font-display text-xl font-extrabold">{formatPrice(b.finalPrice ?? b.estimatedPrice)}</dd></div>
        {b.notes && <div className="sm:col-span-2"><dt className="text-sm text-ink-muted">Your notes</dt><dd className="whitespace-pre-line">{b.notes}</dd></div>}
      </dl>

      {b.status === 'COMPLETED' && (b.hasReview ? <p className="mt-4 text-sm text-ink-muted">Thanks for reviewing this job.</p> : <ReviewForm bookingId={b.id} />)}

      {canCancel && (
        <div className="mt-6">
          {!cancelling ? (
            <Button variant="secondary" onClick={() => setCancelling(true)}>Cancel booking</Button>
          ) : (
            <div className="space-y-3 rounded-xl border border-line bg-white p-5">
              <Textarea label="Reason (optional)" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="danger" onClick={() => cancel.mutate()} loading={cancel.isPending}>Confirm cancellation</Button>
                <Button variant="ghost" onClick={() => setCancelling(false)}>Keep booking</Button>
              </div>
            </div>
          )}
        </div>
      )}
      <div className="mt-8"><ComplaintForm bookingId={b.id} /></div>
    </div>
  );
}
