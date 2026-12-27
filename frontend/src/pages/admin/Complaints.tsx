import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquareWarning } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { fetchAdminComplaints, updateComplaint } from '@/services/endpoints';
import type { AdminComplaint, ComplaintStatus } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Select, Textarea } from '@/components/ui/Field';
import { Pager } from '@/components/ui/DataTable';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

const tone = { OPEN: 'warning', IN_REVIEW: 'primary', RESOLVED: 'success', DISMISSED: 'neutral' } as const;

function Item({ c }: { c: AdminComplaint }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [status, setStatus] = useState<ComplaintStatus>(c.status);
  const [response, setResponse] = useState(c.adminResponse ?? '');
  const save = useMutation({
    mutationFn: () => updateComplaint(c.id, { status, adminResponse: response || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.admin.complaints.all }); notify('success', 'Complaint updated. The reporter has been notified.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });
  return (
    <li className="rounded-xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-bold">{c.subject}</h2><Badge tone={tone[c.status]}>{c.status.replace('_', ' ').toLowerCase()}</Badge>
      </div>
      <p className="mt-1 text-xs text-ink-muted">From {c.author.name} ({c.author.role.toLowerCase()}, {c.author.email}){c.against && <> about {c.against.name} ({c.against.role.toLowerCase()})</>}{c.booking && <> · {c.booking.service.title}</>} · {new Date(c.createdAt).toLocaleDateString()}</p>
      <p className="mt-3 whitespace-pre-line text-sm text-ink-soft">{c.description}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[12rem_1fr]">
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ComplaintStatus)}>
          {(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'] as const).map((s) => <option key={s} value={s}>{s.replace('_', ' ').toLowerCase()}</option>)}
        </Select>
        <Textarea label="Response to the reporter (optional)" rows={2} value={response} onChange={(e) => setResponse(e.target.value)} maxLength={2000} />
      </div>
      <Button className="mt-3" size="sm" loading={save.isPending} onClick={() => save.mutate()}>Save</Button>
    </li>
  );
}

export default function Complaints() {
  const [status, setStatus] = useState('OPEN');
  const [page, setPage] = useState(1);
  const params = { status: status || undefined, page };
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.complaints.list(params), queryFn: () => fetchAdminComplaints(params), placeholderData: (p) => p });
  return (
    <>
      <PageHeading title="Complaints" subtitle="Reports from customers and providers." />
      <div className="mb-4 max-w-xs"><Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All</option><option value="OPEN">Open</option><option value="IN_REVIEW">In review</option><option value="RESOLVED">Resolved</option><option value="DISMISSED">Dismissed</option></Select></div>
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} /> : isLoading || !data ? <Skeleton className="h-48" /> : !data.items.length ? (
        <EmptyState icon={MessageSquareWarning} title="No complaints here" description="Nothing matches this filter right now." />
      ) : (
        <>
          <ul className="space-y-4">{data.items.map((c) => <Item key={`${c.id}-${c.status}`} c={c} />)}</ul>
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </>
      )}
    </>
  );
}
