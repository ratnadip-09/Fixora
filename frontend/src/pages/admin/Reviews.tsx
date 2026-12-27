import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { fetchAdminReviews, setReviewHidden } from '@/services/endpoints';
import { Stars } from '@/components/ui/Stars';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, Pager } from '@/components/ui/DataTable';
import { ErrorState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Field';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

export default function AdminReviews() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [hidden, setHidden] = useState('');
  const [page, setPage] = useState(1);
  const params = { hidden: hidden || undefined, page };
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.reviews.list(params), queryFn: () => fetchAdminReviews(params), placeholderData: (p) => p });
  const toggle = useMutation({
    mutationFn: ({ id, isHidden }: { id: string; isHidden: boolean }) => setReviewHidden(id, isHidden),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.admin.reviews.all }); notify('success', 'Review updated and the provider’s rating recalculated.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });
  return (
    <>
      <PageHeading title="Reviews" subtitle="Hide reviews that break the rules. Hidden reviews no longer count towards a provider’s rating." />
      <div className="mb-4 max-w-xs"><Select label="Visibility" value={hidden} onChange={(e) => { setHidden(e.target.value); setPage(1); }}><option value="">All</option><option value="false">Visible</option><option value="true">Hidden</option></Select></div>
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} /> : isLoading || !data ? <Skeleton className="h-64" /> : (
        <>
          <DataTable caption="Reviews" rows={data.items} columns={[
            { header: 'Review', cell: (r) => <><Stars value={r.rating} />{r.comment && <p className="mt-1 max-w-md text-sm">{r.comment}</p>}</> },
            { header: 'By', cell: (r) => r.customer.name },
            { header: 'For', cell: (r) => r.provider.businessName },
            { header: 'Date', cell: (r) => new Date(r.createdAt).toLocaleDateString() },
            { header: 'Status', cell: (r) => <Badge tone={r.isHidden ? 'danger' : 'success'}>{r.isHidden ? 'hidden' : 'visible'}</Badge> },
            { header: '', cell: (r) => <Button size="sm" variant="secondary" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: r.id, isHidden: !r.isHidden })}>{r.isHidden ? 'Unhide' : 'Hide'}</Button> },
          ]} />
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </>
      )}
    </>
  );
}
