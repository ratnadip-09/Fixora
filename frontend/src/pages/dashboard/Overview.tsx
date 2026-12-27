import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Clock, Search, ShieldCheck, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { formatDateTime, formatPrice } from '@/utils/format';
import { useAuth } from '@/contexts/AuthContext';
import { fetchAdminStats, fetchBookings, fetchCustomerSummary, fetchProviderSummary } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { PageHeading } from '@/components/ui/PageHeading';
import { Badge } from '@/components/ui/Badge';
import { buttonStyles } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

const Heading = PageHeading;

function Stats({ items, loading }: { items: { label: string; value: string | number }[]; loading: boolean }) {
  return (
    <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {loading
        ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)
        : items.map((c) => (
            <div key={c.label} className="rounded-xl border border-line bg-white p-5">
              <dt className="text-sm text-ink-muted">{c.label}</dt>
              <dd className="mt-1 font-display text-3xl font-extrabold">{c.value}</dd>
            </div>
          ))}
    </dl>
  );
}

export function CustomerOverview() {
  const { user } = useAuth();
  const summary = useQuery({ queryKey: queryKeys.bookings.summary, queryFn: fetchCustomerSummary });
  const recent = useQuery({ queryKey: queryKeys.bookings.recent, queryFn: () => fetchBookings('customer', { scope: 'all', limit: 5 }) });
  const s = summary.data;
  return (
    <>
      <Heading title={`Hello, ${user?.name.split(' ')[0]}`} subtitle="Here’s what’s happening with your bookings." />
      {summary.error ? <ErrorState message={getErrorMessage(summary.error)} onRetry={() => summary.refetch()} /> : (
        <Stats loading={summary.isLoading} items={[
          { label: 'Total bookings', value: s?.total ?? 0 }, { label: 'Upcoming', value: s?.upcoming ?? 0 },
          { label: 'Awaiting response', value: s?.pending ?? 0 }, { label: 'Completed', value: s?.completed ?? 0 },
        ]} />
      )}
      <h2 className="mb-3 mt-10 text-lg font-bold">Recent activity</h2>
      {recent.isLoading ? <Skeleton className="h-40" /> : !recent.data?.length ? (
        <EmptyState icon={CalendarCheck} title="No bookings yet" description="When you book a service, you can follow its progress from this page."
          action={<Link to="/services" className={buttonStyles('primary')}><Search className="h-4 w-4" aria-hidden />Browse services</Link>} />
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-white">
          {recent.data.map((b) => (
            <li key={b.id}>
              <Link to={`/customer/bookings/${b.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50">
                <span><span className="font-semibold">{b.service.title}</span><span className="block text-sm text-ink-muted">{b.provider.businessName} · {formatDateTime(b.startsAt, b.provider.timeZone)}</span></span>
                <span className="flex items-center gap-3"><span className="text-sm font-semibold">{formatPrice(b.finalPrice ?? b.estimatedPrice)}</span><BookingStatusBadge status={b.status} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ProviderOverview() {
  const { user } = useAuth();
  const profile = user?.providerProfile;
  const summary = useQuery({ queryKey: queryKeys.bookings.providerSummary, queryFn: fetchProviderSummary, refetchInterval: 60_000 });
  const s = summary.data;
  const status = profile?.verificationStatus ?? 'PENDING';
  const copy = {
    PENDING: { tone: 'warning', icon: Clock, title: 'Verification pending', text: 'An administrator will review your profile. You can prepare your services and availability while you wait.' },
    VERIFIED: { tone: 'success', icon: ShieldCheck, title: 'Verified provider', text: 'Your profile is verified and visible to customers.' },
    REJECTED: { tone: 'danger', icon: ShieldAlert, title: 'Verification not approved', text: profile?.verificationNote ?? 'Please update your profile and contact support.' },
  } as const;
  const c = copy[status];
  const Icon = c.icon;

  return (
    <>
      <Heading title={profile?.businessName ?? 'Your business'} subtitle="Your bookings at a glance." />
      <div className="mb-6 flex gap-4 rounded-xl border border-line bg-white p-5">
        <Icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
        <div>
          <div className="flex items-center gap-2"><h2 className="font-bold">{c.title}</h2><Badge tone={c.tone}>{status.toLowerCase()}</Badge></div>
          <p className="mt-1 text-sm text-ink-muted">{c.text}</p>
        </div>
      </div>
      {summary.error ? <ErrorState message={getErrorMessage(summary.error)} onRetry={() => summary.refetch()} /> : (
        <Stats loading={summary.isLoading} items={[
          { label: 'Pending requests', value: s?.pending ?? 0 }, { label: 'Upcoming jobs', value: s?.upcoming ?? 0 },
          { label: 'Completed jobs', value: s?.completed ?? 0 }, { label: 'Total bookings', value: s?.total ?? 0 },
          { label: 'Total earnings', value: formatPrice(s?.earnings ?? 0) },
          { label: 'Average rating', value: s?.ratingCount ? `${s.ratingAvg.toFixed(1)} (${s.ratingCount})` : 'No reviews yet' },
        ]} />
      )}
      {!!s?.pending && (
        <div className="mt-6"><Link to="/provider/requests" className={buttonStyles('primary')}>Review {s.pending} pending {s.pending === 1 ? 'request' : 'requests'}</Link></div>
      )}
    </>
  );
}

export function AdminOverview() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.stats, queryFn: fetchAdminStats });
  const cards = data && [
    { label: 'Customers', value: data.customers },
    { label: 'Providers', value: data.providers },
    { label: 'Verified providers', value: data.verifiedProviders },
    { label: 'Unverified providers', value: data.unverifiedProviders },
    { label: 'Total bookings', value: data.bookings },
    { label: 'Completed bookings', value: data.completedBookings },
    { label: 'Pending bookings', value: data.pendingBookings },
    { label: 'Awaiting verification', value: data.pendingProviders },
  ];
  return (
    <>
      <Heading title="Platform overview" subtitle="Live counts from the Fixora database." />
      {error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : (
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {isLoading
            ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-24" />)
            : cards?.map((c) => (
                <div key={c.label} className="rounded-xl border border-line bg-white p-5">
                  <dt className="text-sm text-ink-muted">{c.label}</dt>
                  <dd className="mt-1 font-display text-3xl font-extrabold">{c.value}</dd>
                </div>
              ))}
        </dl>
      )}
    </>
  );
}
