import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Briefcase, Heart, MapPin } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { addFavorite, fetchFavorites, fetchProvider, removeFavorite } from '@/services/endpoints';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { Stars } from '@/components/ui/Stars';
import { getErrorMessage } from '@/services/api';
import { formatDuration, formatPrice } from '@/utils/format';
import { buttonStyles } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

export default function ProviderDetail() {
  const { id = '' } = useParams();
  const { data: p, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.provider(id), queryFn: () => fetchProvider(id), retry: false });
  const { user } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const isCustomer = user?.role === 'CUSTOMER';
  const favs = useQuery({ queryKey: queryKeys.favorites, queryFn: fetchFavorites, enabled: isCustomer });
  const isFav = !!favs.data?.some((f) => f.id === id);
  const toggleFav = useMutation({
    mutationFn: () => (isFav ? removeFavorite(id) : addFavorite(id)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.favorites }); notify('success', isFav ? 'Removed from favorites.' : 'Saved to favorites.'); },
    onError: () => notify('error', 'Couldn’t update favorites. Please try again.'),
  });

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
            <span className="flex items-center gap-1"><Stars value={p.ratingAvg} />{p.ratingCount ? `${p.ratingAvg.toFixed(1)} (${p.ratingCount})` : 'No reviews yet'}</span>
            {p.city && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden />{p.city}, within {p.serviceRadiusKm} km</span>}
            <span className="flex items-center gap-1"><Briefcase className="h-4 w-4" aria-hidden />{p.experienceYears} yrs experience</span>
          </p>
        </div>
        {isCustomer && (
          <button onClick={() => toggleFav.mutate()} disabled={toggleFav.isPending} aria-pressed={isFav} className="ml-auto flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">
            <Heart className={isFav ? 'h-4 w-4 fill-red-500 text-red-500' : 'h-4 w-4'} aria-hidden />{isFav ? 'Saved' : 'Save'}
          </button>
        )}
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

      <section className="mt-10" aria-labelledby="rev">
        <h2 id="rev" className="text-xl font-bold">Reviews</h2>
        {p.reviews.length === 0 ? <p className="mt-3 text-ink-muted">No reviews yet.</p> : (
          <ul className="mt-4 space-y-4">
            {p.reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-line bg-white p-5">
                <div className="flex items-center justify-between"><Stars value={r.rating} /><span className="text-xs text-ink-muted">{new Date(r.createdAt).toLocaleDateString()}</span></div>
                {r.comment && <p className="mt-2 text-sm text-ink-soft">{r.comment}</p>}
                <p className="mt-2 text-xs font-medium text-ink-muted">{r.reviewer}</p>
                {r.providerReply && <p className="mt-3 rounded-lg bg-canvas p-3 text-sm"><strong>Reply from {p.businessName}:</strong> {r.providerReply}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
