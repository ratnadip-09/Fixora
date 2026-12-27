import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { deleteService, fetchMyServicesPage, updateService } from '@/services/endpoints';
import { formatDuration, formatPrice } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonStyles } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { Pager } from '@/components/ui/DataTable';
import { queryKeys } from '@/services/queryKeys';

export default function MyServices() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const { data, isLoading, error, refetch, page, setPage } = usePagedQuery({ queryKey: queryKeys.myServices.page, queryFn: fetchMyServicesPage });
  const done = () => qc.invalidateQueries({ queryKey: queryKeys.myServices.all });
  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updateService(id, { isActive }),
    onSuccess: (_, v) => { done(); notify('success', v.isActive ? 'Service is now visible.' : 'Service hidden from customers.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: deleteService,
    onSuccess: () => { done(); notify('success', 'Service deleted.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });

  return (
    <>
      <PageHeading title="My services" subtitle="Services appear to customers once your profile is verified."
        action={<Link to="/provider/services/new" className={buttonStyles('primary')}><Plus className="h-4 w-4" aria-hidden />Add service</Link>} />
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>
        : !data?.items.length ? (
          <EmptyState icon={Briefcase} title="No services yet" description="Add your first service with a price and duration so customers can find you."
            action={<Link to="/provider/services/new" className={buttonStyles('primary')}>Add service</Link>} />
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-white">
            {data.items.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><h2 className="font-bold">{s.title}</h2><Badge tone={s.isActive ? 'success' : 'neutral'}>{s.isActive ? 'Visible' : 'Hidden'}</Badge></div>
                  <p className="text-sm text-ink-muted">{s.category?.name} · {formatPrice(s.basePrice)}{s.priceUnit === 'HOURLY' ? ' / hour' : ''} · {formatDuration(s.durationMinutes)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => toggle.mutate({ id: s.id, isActive: !s.isActive })} disabled={toggle.isPending}>{s.isActive ? 'Hide' : 'Show'}</Button>
                  <Link to={`/provider/services/${s.id}/edit`} className={buttonStyles('secondary', 'sm')}><Pencil className="h-4 w-4" aria-hidden />Edit</Link>
                  <Button variant="ghost" size="sm" aria-label={`Delete ${s.title}`}
                    onClick={() => window.confirm(`Delete “${s.title}”? This can’t be undone.`) && remove.mutate(s.id)}><Trash2 className="h-4 w-4 text-red-600" aria-hidden /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      {data && data.pages > 1 && <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />}
    </>
  );
}
