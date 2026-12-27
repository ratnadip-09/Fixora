import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { fetchAdminProviders, setVerification } from '@/services/endpoints';
import type { VerificationStatus } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/utils/cn';
import { queryKeys } from '@/services/queryKeys';

const tabs: { value: VerificationStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' }, { value: 'VERIFIED', label: 'Verified' }, { value: 'REJECTED', label: 'Rejected' },
];
const tone = { PENDING: 'warning', VERIFIED: 'success', REJECTED: 'danger' } as const;

export default function Verification() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [tab, setTab] = useState<VerificationStatus>('PENDING');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.providers.list(tab), queryFn: () => fetchAdminProviders(tab) });

  const decide = useMutation({
    mutationFn: ({ id, status }: { id: string; status: VerificationStatus }) => setVerification(id, status, notes[id]),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: queryKeys.admin.providers.all });
      qc.invalidateQueries({ queryKey: queryKeys.admin.stats });
      notify('success', v.status === 'VERIFIED' ? 'Provider verified.' : v.status === 'REJECTED' ? 'Provider rejected.' : 'Moved back to pending.');
    },
    onError: (e) => notify('error', getErrorMessage(e)),
  });

  return (
    <>
      <PageHeading title="Provider verification" subtitle="Verified providers and their active services become visible to customers." />
      <div role="tablist" aria-label="Verification status" className="mb-6 inline-flex rounded-lg border border-line bg-white p-1">
        {tabs.map((t) => (
          <button key={t.value} role="tab" aria-selected={tab === t.value} onClick={() => setTab(t.value)}
            className={cn('rounded-md px-4 py-1.5 text-sm font-semibold', tab === t.value ? 'bg-primary text-white' : 'text-ink-soft hover:bg-slate-100')}>{t.label}</button>
        ))}
      </div>
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <Skeleton className="h-40" />
        : !data?.length ? <EmptyState icon={ShieldCheck} title={`No ${tab.toLowerCase()} providers`} description="New provider sign-ups will appear under Pending." />
        : (
          <ul className="space-y-4">
            {data.map((p) => (
              <li key={p.id} className="rounded-xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">{p.businessName} <Badge tone={tone[p.verificationStatus]}>{p.verificationStatus.toLowerCase()}</Badge></h2>
                    <p className="text-sm text-ink-muted">{p.user.name} · {p.user.email}{p.user.phone ? ` · ${p.user.phone}` : ''}</p>
                    <p className="text-sm text-ink-muted">{p.city ?? 'No city set'} · {p.experienceYears} yrs · {p._count.services} services listed</p>
                  </div>
                </div>
                {p.bio && <p className="mt-3 line-clamp-3 text-sm text-ink-soft">{p.bio}</p>}
                {p.verificationNote && <p className="mt-2 text-sm text-ink-muted">Note: {p.verificationNote}</p>}
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <div className="min-w-[14rem] flex-1">
                    <label htmlFor={`n-${p.id}`} className="mb-1 block text-xs font-medium text-ink-muted">Note to provider (optional)</label>
                    <input id={`n-${p.id}`} maxLength={300} value={notes[p.id] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [p.id]: e.target.value }))}
                      className="h-10 w-full rounded-lg border border-line px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
                  </div>
                  {p.verificationStatus !== 'VERIFIED' && <Button size="sm" onClick={() => decide.mutate({ id: p.id, status: 'VERIFIED' })} disabled={decide.isPending}>Verify</Button>}
                  {p.verificationStatus !== 'REJECTED' && <Button size="sm" variant="danger" onClick={() => decide.mutate({ id: p.id, status: 'REJECTED' })} disabled={decide.isPending}>Reject</Button>}
                  {p.verificationStatus !== 'PENDING' && <Button size="sm" variant="secondary" onClick={() => decide.mutate({ id: p.id, status: 'PENDING' })} disabled={decide.isPending}>Reset to pending</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
    </>
  );
}
