import { useQuery } from '@tanstack/react-query';
import { CalendarCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchBookings } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { formatDateTime, formatPrice } from '@/utils/format';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { buttonStyles } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

const tabs = [{ v: 'upcoming', l: 'Upcoming' }, { v: 'past', l: 'History' }, { v: 'all', l: 'All' }] as const;

export default function MyBookings() {
  const [scope, setScope] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.bookings.list(scope), queryFn: () => fetchBookings('customer', { scope }) });

  return (
    <>
      <PageHeading title="My bookings" subtitle="Follow requests and revisit past jobs." />
      <div role="tablist" aria-label="Booking filter" className="mb-6 inline-flex rounded-lg border border-line bg-white p-1">
        {tabs.map((t) => (
          <button key={t.v} role="tab" aria-selected={scope === t.v} onClick={() => setScope(t.v)}
            className={cn('rounded-md px-4 py-1.5 text-sm font-semibold', scope === t.v ? 'bg-primary text-white' : 'text-ink-soft hover:bg-slate-100')}>{t.l}</button>
        ))}
      </div>
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
        : !data?.length ? (
          <EmptyState icon={CalendarCheck} title={scope === 'upcoming' ? 'No upcoming bookings' : 'Nothing here yet'} description="Find a local professional and book a time that suits you."
            action={<Link to="/services" className={buttonStyles('primary')}>Browse services</Link>} />
        ) : (
          <ul className="space-y-3">
            {data.map((b) => (
              <li key={b.id}>
                <Link to={`/customer/bookings/${b.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-5 hover:border-primary">
                  <div className="min-w-0">
                    <p className="font-bold">{b.service.title}</p>
                    <p className="text-sm text-ink-muted">{b.provider.businessName} · {formatDateTime(b.startsAt, b.provider.timeZone)}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-semibold">{formatPrice(b.finalPrice ?? b.estimatedPrice)}</span>
                    <BookingStatusBadge status={b.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </>
  );
}
