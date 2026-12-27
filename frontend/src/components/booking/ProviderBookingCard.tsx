import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MapPin, Phone, User } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { bookingAction } from '@/services/endpoints';
import type { Booking } from '@/types';
import { formatDateTime, formatDuration, formatPrice } from '@/utils/format';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { ComplaintForm } from '@/components/support/ComplaintForm';
import { Button } from '@/components/ui/Button';
import { queryKeys } from '@/services/queryKeys';

type Mode = null | 'reject' | 'cancel' | 'complete';

/** One booking from the provider's point of view, with the actions allowed for its status. */
export function ProviderBookingCard({ b }: { b: Booking }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [mode, setMode] = useState<Mode>(null);
  const [text, setText] = useState('');

  const run = useMutation({
    mutationFn: (body: Parameters<typeof bookingAction>[1]) => bookingAction(b.id, body),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: queryKeys.bookings.all });
      qc.invalidateQueries({ queryKey: queryKeys.notifications });
      setMode(null);
      setText('');
      notify('success', { accept: 'Booking accepted.', reject: 'Request declined.', start: 'Job started.', complete: 'Job marked as completed.', cancel: 'Booking cancelled.' }[v.action]);
    },
    onError: (e) => notify('error', getErrorMessage(e)),
  });

  const submitMode = () => {
    if (mode === 'reject') run.mutate({ action: 'reject', reason: text || undefined });
    if (mode === 'cancel') run.mutate({ action: 'cancel', reason: text });
    if (mode === 'complete') run.mutate({ action: 'complete', finalPrice: text ? Number(text) : undefined });
  };

  const tz = b.provider.timeZone;
  return (
    <li className="rounded-xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">{b.service.title}</h2>
          <p className="text-sm text-ink-muted">{formatDateTime(b.startsAt, tz)} · {formatDuration(b.service.durationMinutes)}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-semibold">{formatPrice(b.finalPrice ?? b.estimatedPrice)}</span>
          <BookingStatusBadge status={b.status} />
        </div>
      </div>

      <ul className="mt-3 space-y-1 text-sm text-ink-soft">
        <li className="flex items-center gap-2"><User className="h-4 w-4 text-ink-muted" aria-hidden />{b.customer?.name}</li>
        <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-ink-muted" aria-hidden />{b.serviceAddress ?? `${b.serviceCity} (full address shared after you accept)`}</li>
        {b.customer?.phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-ink-muted" aria-hidden />{b.customer.phone}</li>}
      </ul>
      {b.notes && <p className="mt-3 rounded-lg bg-canvas p-3 text-sm">“{b.notes}”</p>}
      {b.cancelReason && <p className="mt-3 text-sm text-ink-muted">Reason: {b.cancelReason}</p>}

      {mode ? (
        <div className="mt-4 space-y-3 rounded-lg bg-canvas p-4">
          <label className="block text-sm font-medium text-ink-soft" htmlFor={`m-${b.id}`}>
            {mode === 'complete' ? `Final price (leave empty to use ${formatPrice(b.estimatedPrice)})` : mode === 'cancel' ? 'Reason for the customer (required)' : 'Reason (optional)'}
          </label>
          <input id={`m-${b.id}`} value={text} onChange={(e) => setText(e.target.value)} type={mode === 'complete' ? 'number' : 'text'} min={mode === 'complete' ? 1 : undefined}
            className="h-10 w-full rounded-lg border border-line px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <div className="flex gap-2">
            <Button size="sm" variant={mode === 'complete' ? 'primary' : 'danger'} loading={run.isPending} disabled={mode === 'cancel' && !text.trim()} onClick={submitMode}>
              {mode === 'complete' ? 'Mark completed' : mode === 'cancel' ? 'Cancel booking' : 'Decline request'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setMode(null)}>Back</Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {b.status === 'PENDING' && (<><Button size="sm" loading={run.isPending} onClick={() => run.mutate({ action: 'accept' })}>Accept</Button><Button size="sm" variant="secondary" onClick={() => setMode('reject')}>Decline</Button></>)}
          {b.status === 'ACCEPTED' && (<><Button size="sm" loading={run.isPending} onClick={() => run.mutate({ action: 'start' })}>Start job</Button><Button size="sm" variant="secondary" onClick={() => setMode('cancel')}>Cancel</Button></>)}
          {b.status === 'IN_PROGRESS' && <Button size="sm" onClick={() => setMode('complete')}>Complete job</Button>}
        </div>
      )}
      <div className="mt-3"><ComplaintForm bookingId={b.id} /></div>
    </li>
  );
}
