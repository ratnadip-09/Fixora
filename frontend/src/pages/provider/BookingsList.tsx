import { useQuery } from '@tanstack/react-query';
import { CalendarClock, Inbox } from 'lucide-react';
import { useState } from 'react';
import { fetchBookings } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { ProviderBookingCard } from '@/components/booking/ProviderBookingCard';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

function useList(params: Parameters<typeof fetchBookings>[1]) {
  return useQuery({ queryKey: queryKeys.bookings.provider(params), queryFn: () => fetchBookings('provider', params), refetchInterval: 30_000 });
}

function Body({ q, empty }: { q: ReturnType<typeof useList>; empty: React.ReactNode }) {
  if (q.error) return <ErrorState message={getErrorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (q.isLoading) return <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-36" />)}</div>;
  if (!q.data?.length) return <>{empty}</>;
  return <ul className="space-y-4">{q.data.map((b) => <ProviderBookingCard key={b.id} b={b} />)}</ul>;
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
  const q = useList({ scope: tab });
  const filtered = { ...q, data: tab === 'upcoming' ? q.data?.filter((b) => b.status !== 'PENDING') : q.data } as typeof q;
  return (
    <>
      <PageHeading title="Appointments" subtitle="Start and complete jobs, or review your history." />
      <div role="tablist" aria-label="Appointment filter" className="mb-6 inline-flex rounded-lg border border-line bg-white p-1">
        {([['upcoming', 'Upcoming'], ['past', 'History']] as const).map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={cn('rounded-md px-4 py-1.5 text-sm font-semibold', tab === v ? 'bg-primary text-white' : 'text-ink-soft hover:bg-slate-100')}>{l}</button>
        ))}
      </div>
      <Body q={filtered} empty={<EmptyState icon={CalendarClock} title={tab === 'upcoming' ? 'No upcoming appointments' : 'No history yet'} description="Accepted bookings show up here." />} />
    </>
  );
}
