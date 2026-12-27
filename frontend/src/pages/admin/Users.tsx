import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { fetchAdminUsers, setUserStatus } from '@/services/endpoints';
import type { AdminUser } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, Pager } from '@/components/ui/DataTable';
import { ErrorState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

export default function Users() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const params = { q: q || undefined, role: role || undefined, status: status || undefined, page };
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.users.list(params), queryFn: () => fetchAdminUsers(params), placeholderData: (p) => p });

  const toggle = useMutation({
    mutationFn: (u: AdminUser) => setUserStatus(u.id, u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.admin.users.all }); notify('success', 'Account updated.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <>
      <PageHeading title="Users" subtitle="Suspend or reactivate customer and provider accounts. Suspending signs the person out and hides a provider from search." />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Input label="Search name or email" value={q} onChange={(e) => reset(setQ)(e.target.value)} />
        <Select label="Role" value={role} onChange={(e) => reset(setRole)(e.target.value)}><option value="">All roles</option><option value="CUSTOMER">Customers</option><option value="PROVIDER">Providers</option><option value="ADMIN">Admins</option></Select>
        <Select label="Status" value={status} onChange={(e) => reset(setStatus)(e.target.value)}><option value="">Any status</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option></Select>
      </div>
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} /> : isLoading || !data ? <Skeleton className="h-64" /> : (
        <>
          <DataTable caption="Users" rows={data.items} columns={[
            { header: 'Name', cell: (u) => <><p className="font-semibold">{u.name}</p><p className="text-xs text-ink-muted">{u.email}</p></> },
            { header: 'Role', cell: (u) => <>{u.role.toLowerCase()}{u.providerProfile && <p className="text-xs text-ink-muted">{u.providerProfile.businessName}</p>}</> },
            { header: 'Status', cell: (u) => <Badge tone={u.status === 'ACTIVE' ? 'success' : 'danger'}>{u.status.toLowerCase()}</Badge> },
            { header: 'Joined', cell: (u) => new Date(u.createdAt).toLocaleDateString() },
            { header: '', cell: (u) => u.role === 'ADMIN' ? <span className="text-xs text-ink-muted">Protected</span> : <Button size="sm" variant={u.status === 'ACTIVE' ? 'secondary' : 'primary'} disabled={toggle.isPending} onClick={() => window.confirm(u.status === 'ACTIVE' ? `Suspend ${u.name}?` : `Reactivate ${u.name}?`) && toggle.mutate(u)}>{u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</Button> },
          ]} />
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </>
      )}
    </>
  );
}
