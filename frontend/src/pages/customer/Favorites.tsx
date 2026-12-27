import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { fetchFavoritesPage, removeFavorite } from '@/services/endpoints';
import { Stars } from '@/components/ui/Stars';
import { Button, buttonStyles } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { Pager } from '@/components/ui/DataTable';
import { queryKeys } from '@/services/queryKeys';

export default function Favorites() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const { data, isLoading, error, refetch, page, setPage } = usePagedQuery({ queryKey: queryKeys.favoritesPage, queryFn: fetchFavoritesPage });
  const remove = useMutation({
    mutationFn: removeFavorite,
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.favorites }); notify('success', 'Removed from favorites.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });
  return (
    <>
      <PageHeading title="Favorites" subtitle="Providers you’ve saved for next time." />
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="grid gap-4 sm:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-28" />)}</div>
        : !data?.items.length ? <EmptyState icon={Heart} title="No favorites yet" description="Save providers from their profile page to find them quickly later." action={<Link to="/services" className={buttonStyles('primary')}>Browse services</Link>} />
        : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {data.items.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-5">
                <div className="min-w-0">
                  <Link to={`/providers/${p.id}`} className="font-bold hover:underline">{p.businessName}</Link>
                  <p className="mt-1 flex items-center gap-2 text-sm text-ink-muted"><Stars value={p.ratingAvg} />{p.ratingCount ? `(${p.ratingCount})` : 'New'}</p>
                  <p className="text-sm text-ink-muted">{p.city ?? 'Location not set'} · {p._count.services} {p._count.services === 1 ? 'service' : 'services'}</p>
                </div>
                <Button variant="ghost" size="sm" aria-label={`Remove ${p.businessName} from favorites`} onClick={() => remove.mutate(p.id)} disabled={remove.isPending}><Heart className="h-4 w-4 fill-red-500 text-red-500" aria-hidden /></Button>
              </li>
            ))}
          </ul>
        )}
      {data && data.pages > 1 && <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />}
    </>
  );
}
