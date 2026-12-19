import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Briefcase, MapPin, Star } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { fetchProvider } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { formatDuration, formatPrice } from '@/utils/format';
import { buttonStyles } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';

export default function ProviderDetail() {
  const { id = '' } = useParams();
  const { data: p, isLoading, error, refetch } = useQuery({ queryKey: ['provider', id], queryFn: () => fetchProvider(id), retry: false });

  if (isLoading) return <div className="container-page space-y-4 py-12"><Skeleton className="h-12 w-1/2" /><Skeleton className="h-40" /></div>;
  if (error || !p)
    return (
      <div className="container-page py-12">
        <ErrorState message={getErrorMessage(error, 'This provider isn’t available.')} onRetry={() => refetch()} />
        <Link to="/services" className={buttonStyles('secondary', 'md', 'mt-6')}>Back to services</Link>
      </div>
    );

  return (
    <div className="container-page py-12">
      <header className="flex items-center gap-5">
        {p.user.avatarUrl ? (
          <img src={p.user.avatarUrl} alt="" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-50 font-display text-3xl font-extrabold text-primary">{p.businessName[0]}</span>
        )}
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-extrabold">{p.businessName}<BadgeCheck className="h-6 w-6 text-accent-700" aria-label="Verified provider" /></h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
            <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden />{p.ratingCount ? `${p.ratingAvg.toFixed(1)} (${p.ratingCount})` : 'No reviews yet'}</span>
            {p.city && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden />{p.city}, within {p.serviceRadiusKm} km</span>}
            <span className="flex items-center gap-1"><Briefcase className="h-4 w-4" aria-hidden />{p.experienceYears} yrs experience</span>
          </p>
        </div>
      </header>

      {p.bio && <p className="mt-8 max-w-2xl whitespace-pre-line text-ink-soft">{p.bio}</p>}

      {p.portfolioImages.length > 0 && (
        <section className="mt-10" aria-labelledby="work">
          <h2 id="work" className="text-xl font-bold">Past work</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {p.portfolioImages.map((u) => <li key={u}><img src={u} alt="Example of completed work" className="aspect-square w-full rounded-lg object-cover" loading="lazy" /></li>)}
          </ul>
        </section>
      )}

      <section className="mt-10" aria-labelledby="svc">
        <h2 id="svc" className="text-xl font-bold">Services</h2>
        {p.services.length === 0 ? <p className="mt-3 text-ink-muted">This provider hasn’t listed any services yet.</p> : (
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-white">
            {p.services.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div className="min-w-0">
                  <Link to={`/services/${s.id}`} className="font-semibold hover:underline">{s.title}</Link>
                  <p className="text-sm text-ink-muted">{s.category.name} · {formatDuration(s.durationMinutes)}</p>
                </div>
                <p className="font-display text-lg font-extrabold">{formatPrice(s.basePrice)}<span className="ml-1 text-xs font-medium text-ink-muted">{s.priceUnit === 'HOURLY' ? '/ hour' : 'per job'}</span></p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
