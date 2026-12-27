import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { fetchAdminServices, setServiceActive } from '@/services/endpoints';
import { formatPrice } from '@/utils/format';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, Pager } from '@/components/ui/DataTable';
import { ErrorState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

export default function AdminServices() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [q, setQ] = useState('');
  const [active, setActive] = useState('');
  const [page, setPage] = useState(1);
  const params = { q: q || undefined, active: active || undefined, page };
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.services.list(params), queryFn: () => fetchAdminServices(params), placeholderData: (p) => p });
  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => setServiceActive(id, isActive),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.admin.services.all }); notify('success', 'Service updated.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });
  return (
    <>
      <PageHeading title="Services" subtitle="Every service listed on the platform. Hide a service that breaks the rules." />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Input label="Search service or provider" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <Select label="Visibility" value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}><option value="">All</option><option value="true">Visible</option><option value="false">Hidden</option></Select>
      </div>
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} /> : isLoading || !data ? <Skeleton className="h-64" /> : (
        <>
          <DataTable caption="Services" rows={data.items} columns={[
            { header: 'Service', cell: (s) => <><p className="font-semibold">{s.title}</p><p className="text-xs text-ink-muted">{s.category.name}</p></> },
            { header: 'Provider', cell: (s) => s.provider.businessName },
            { header: 'Price', cell: (s) => `${formatPrice(s.basePrice)}${s.priceUnit === 'HOURLY' ? ' / h' : ''}` },
            { header: 'Status', cell: (s) => <Badge tone={s.isActive ? 'success' : 'neutral'}>{s.isActive ? 'visible' : 'hidden'}</Badge> },
            { header: '', cell: (s) => <Button size="sm" variant="secondary" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: s.id, isActive: !s.isActive })}>{s.isActive ? 'Hide' : 'Show'}</Button> },
          ]} />
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </>
      )}
    </>
  );
}
