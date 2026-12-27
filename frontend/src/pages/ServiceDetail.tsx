import { useQuery } from '@tanstack/react-query';
import { Clock, MapPin, Star } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { fetchService } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { formatDuration, formatPrice } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { buttonStyles } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/services/queryKeys';

export default function ServiceDetail() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data: s, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.service(id), queryFn: () => fetchService(id), retry: false });

  if (isLoading) return <div className="container-page space-y-4 py-12"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-48" /></div>;
  if (error || !s)
    return (
      <div className="container-page py-12">
        <ErrorState message={getErrorMessage(error, 'This service isn’t available.')} onRetry={() => refetch()} />
        <Link to="/services" className={buttonStyles('secondary', 'md', 'mt-6')}>Back to services</Link>
      </div>
    );

  return (
    <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_22rem]">
      <div>
        <Link to="/services" className="text-sm font-semibold text-primary hover:underline">All services</Link>
        <div className="mt-3"><Badge tone="primary">{s.category.name}</Badge></div>
        <h1 className="mt-3 text-3xl font-extrabold">{s.title}</h1>
        <p className="mt-4 whitespace-pre-line text-ink-soft">{s.description}</p>
        <dl className="mt-8 grid max-w-md grid-cols-2 gap-4 text-sm">
          <div><dt className="text-ink-muted">Typical duration</dt><dd className="mt-0.5 flex items-center gap-1.5 font-semibold"><Clock className="h-4 w-4" aria-hidden />{formatDuration(s.durationMinutes)}</dd></div>
          <div><dt className="text-ink-muted">Service area</dt><dd className="mt-0.5 flex items-center gap-1.5 font-semibold"><MapPin className="h-4 w-4" aria-hidden />{s.provider.city ?? 'Contact provider'} · {s.provider.serviceRadiusKm} km</dd></div>
        </dl>
      </div>

      <aside className="self-start rounded-xl border border-line bg-white p-6 shadow-lift">
        <p className="font-display text-3xl font-extrabold">{formatPrice(s.basePrice)}</p>
        <p className="text-sm text-ink-muted">{s.priceUnit === 'HOURLY' ? 'per hour' : 'per job'}</p>
        <div className="mt-5 border-t border-line pt-5">
          <Link to={`/providers/${s.provider.id}`} className="font-semibold hover:underline">{s.provider.businessName}</Link>
          <p className="mt-1 flex items-center gap-1 text-sm text-ink-muted">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden />
            {s.provider.ratingCount ? `${s.provider.ratingAvg.toFixed(1)} · ${s.provider.ratingCount} reviews` : 'No reviews yet'}
          </p>
        </div>
        {user && user.role !== 'CUSTOMER' ? (
          <p className="mt-5 rounded-lg bg-slate-100 p-3 text-sm text-ink-soft">Sign in with a customer account to book this service.</p>
        ) : (
          <Link to={`/book/${s.id}`} className={buttonStyles('primary', 'lg', 'mt-5 w-full')}>Book this service</Link>
        )}
      </aside>
    </div>
  );
}
