import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Tags } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { createCategory, fetchAdminCategories, updateCategory } from '@/services/endpoints';
import type { AdminCategory } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

function CategoryForm({ initial, submitLabel, onSubmit, onCancel }: {
  initial?: AdminCategory; submitLabel: string; onSubmit: (v: { name: string; description: string }) => Promise<unknown>; onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await onSubmit({ name, description }); if (!initial) { setName(''); setDescription(''); } } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
      <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
      <Input label="Description" value={description} onChange={(e) => setDescription(e.target.value)} required minLength={5} />
      <div className="flex gap-2"><Button type="submit" loading={busy}>{submitLabel}</Button>{onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}</div>
    </form>
  );
}

export default function Categories() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.categories, queryFn: fetchAdminCategories });
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: queryKeys.admin.categories }), qc.invalidateQueries({ queryKey: queryKeys.categories })]);

  const create = useMutation({ mutationFn: createCategory, onSuccess: () => { refresh(); notify('success', 'Category added.'); }, onError: (e) => notify('error', getErrorMessage(e)) });
  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Partial<{ name: string; description: string; isActive: boolean }>) => updateCategory(id, body),
    onSuccess: () => { refresh(); setEditing(null); notify('success', 'Category updated.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });

  return (
    <>
      <PageHeading title="Service categories" subtitle="Categories shown across the site come from this list. Deactivate instead of deleting so existing services stay intact." />
      <section className="mb-8 rounded-xl border border-line bg-white p-5" aria-label="Add category">
        <h2 className="mb-3 font-bold">Add a category</h2>
        <CategoryForm submitLabel="Add category" onSubmit={(v) => create.mutateAsync(v).catch(() => undefined)} />
      </section>
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <Skeleton className="h-48" />
        : !data?.length ? <EmptyState icon={Tags} title="No categories" description="Add the first category above." />
        : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-white">
            {data.map((c) => (
              <li key={c.id} className="p-5">
                {editing === c.id ? (
                  <CategoryForm initial={c} submitLabel="Save" onCancel={() => setEditing(null)} onSubmit={(v) => update.mutateAsync({ id: c.id, ...v }).catch(() => undefined)} />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2"><h3 className="font-bold">{c.name}</h3><Badge tone={c.isActive ? 'success' : 'neutral'}>{c.isActive ? 'Active' : 'Inactive'}</Badge></div>
                      <p className="text-sm text-ink-muted">{c.description} · {c._count.services} {c._count.services === 1 ? 'service' : 'services'}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setEditing(c.id)}>Edit</Button>
                      <Button variant="secondary" size="sm" onClick={() => update.mutate({ id: c.id, isActive: !c.isActive })}>{c.isActive ? 'Deactivate' : 'Activate'}</Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
    </>
  );
}
