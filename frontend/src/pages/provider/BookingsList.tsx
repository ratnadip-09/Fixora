import { CalendarClock, Inbox } from 'lucide-react';
import { useState } from 'react';
import { fetchBookingsPage } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { ProviderBookingCard } from '@/components/booking/ProviderBookingCard';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { Pager } from '@/components/ui/DataTable';
import { queryKeys } from '@/services/queryKeys';

function useList(params: NonNullable<Parameters<typeof fetchBookingsPage>[2]>) {
  return usePagedQuery({
    queryKey: (page) => queryKeys.bookings.provider({ ...params, page }),
    queryFn: (page) => fetchBookingsPage('provider', page, params),
    refetchInterval: 30_000,
  });
}

function Body({ q, empty }: { q: ReturnType<typeof useList>; empty: React.ReactNode }) {
  if (q.error) return <ErrorState message={getErrorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (q.isLoading) return <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-36" />)}</div>;
  if (!q.data?.items.length) return <>{empty}</>;
  return (
    <>
      <ul className="space-y-4">{q.data.items.map((b) => <ProviderBookingCard key={b.id} b={b} />)}</ul>
      {q.data.pages > 1 && <Pager page={q.page} total={q.data.total} pageSize={q.data.pageSize} onPage={q.setPage} />}
    </>
  );
}

export function BookingRequests() {
  const q = useList({ scope: 'upcoming', status: 'PENDING' });
  return (
    <>
      <PageHeading title="Booking requests" subtitle="Accept or decline new requests. The customer’s full address is shared once you accept." />
      <Body q={q} empty={<EmptyState icon={Inbox} title="No pending requests" description="New requests from customers will appear here and in your notifications." />} />
    </>
  );
}

export function Appointments() {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  // "scheduled" leaves out pending requests on the server, so page counts stay right.
  const q = useList({ scope: tab === 'upcoming' ? 'scheduled' : 'past' });
  return (
    <>
      <PageHeading title="Appointments" subtitle="Start and complete jobs, or review your history." />
      <div role="tablist" aria-label="Appointment filter" className="mb-6 inline-flex rounded-lg border border-line bg-white p-1">
        {([['upcoming', 'Upcoming'], ['past', 'History']] as const).map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} onClick={() => { setTab(v); q.setPage(1); }} className={cn('rounded-md px-4 py-1.5 text-sm font-semibold', tab === v ? 'bg-primary text-white' : 'text-ink-soft hover:bg-slate-100')}>{l}</button>
        ))}
      </div>
      <Body q={q} empty={<EmptyState icon={CalendarClock} title={tab === 'upcoming' ? 'No upcoming appointments' : 'No history yet'} description="Accepted bookings show up here." />} />
    </>
  );
}
