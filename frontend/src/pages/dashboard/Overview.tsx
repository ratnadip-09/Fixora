import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Clock, Search, ShieldCheck, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { fetchAdminStats } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { Badge } from '@/components/ui/Badge';
import { buttonStyles } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
      <p className="mt-1 text-ink-muted">{subtitle}</p>
    </div>
  );
}

export function CustomerOverview() {
  const { user } = useAuth();
  return (
    <>
      <Heading title={`Hello, ${user?.name.split(' ')[0]}`} subtitle="Your bookings and activity will appear here." />
      <EmptyState
        icon={CalendarCheck}
        title="No bookings yet"
        description="When you book a service, you can follow its progress from this page."
        action={<Link to="/services" className={buttonStyles('primary')}><Search className="h-4 w-4" aria-hidden />Browse services</Link>}
      />
    </>
  );
}

export function ProviderOverview() {
  const { user } = useAuth();
  const profile = user?.providerProfile;
  const status = profile?.verificationStatus ?? 'PENDING';
  const copy = {
    PENDING: { tone: 'warning', icon: Clock, title: 'Verification pending', text: 'An administrator will review your profile. You can prepare your services while you wait.' },
    VERIFIED: { tone: 'success', icon: ShieldCheck, title: 'Verified provider', text: 'Your profile is verified and visible to customers.' },
    REJECTED: { tone: 'danger', icon: ShieldAlert, title: 'Verification not approved', text: profile?.verificationNote ?? 'Please update your profile and contact support.' },
  } as const;
  const c = copy[status];
  const Icon = c.icon;

  return (
    <>
      <Heading title={profile?.businessName ?? 'Your business'} subtitle="Requests, appointments and earnings will appear here." />
      <div className="flex gap-4 rounded-xl border border-line bg-white p-5">
        <Icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-bold">{c.title}</h2>
            <Badge tone={c.tone}>{status.toLowerCase()}</Badge>
          </div>
          <p className="mt-1 text-sm text-ink-muted">{c.text}</p>
        </div>
      </div>
      <div className="mt-6">
        <EmptyState icon={CalendarCheck} title="No booking requests yet" description="Once your services are listed and you are verified, new requests will show up here." />
      </div>
    </>
  );
}

export function AdminOverview() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin-stats'], queryFn: fetchAdminStats });
  const cards = data && [
    { label: 'Customers', value: data.customers },
    { label: 'Providers', value: data.providers },
    { label: 'Verified providers', value: data.verifiedProviders },
    { label: 'Unverified providers', value: data.unverifiedProviders },
  ];
  return (
    <>
      <Heading title="Platform overview" subtitle="Live counts from the Fixora database." />
      {error ? (
        <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : (
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {isLoading
            ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24" />)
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
