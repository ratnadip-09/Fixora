import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { iconForCategory } from '@/features/categoryIcons';
import { fetchCategories } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';

export default function Services() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });

  const term = q.trim().toLowerCase();
  const list = (data ?? []).filter((c) => !term || `${c.name} ${c.description}`.toLowerCase().includes(term));

  return (
    <div className="container-page py-12">
      <h1 className="text-3xl font-extrabold">Browse services</h1>
      <p className="mt-2 max-w-xl text-ink-muted">Pick a category to see what local professionals offer. Provider listings, prices and booking arrive in the next release.</p>

      <div className="relative mt-6 max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" aria-hidden />
        <input
          type="search"
          aria-label="Search services"
          placeholder="Search plumbing, cleaning, AC…"
          value={q}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
          className="h-11 w-full rounded-lg border border-line bg-white pl-10 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div className="mt-8">
        {error ? (
          <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        ) : isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28" />)}
          </div>
        ) : list.length === 0 ? (
          <EmptyState icon={Search} title="No matching services" description="Try a different word, such as “repair” or “cleaning”." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => {
              const Icon = iconForCategory(c.slug);
              return (
                <li key={c.id} className="flex gap-4 rounded-xl border border-line bg-white p-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h2 className="text-base font-bold">{c.name}</h2>
                    <p className="mt-1 text-sm text-ink-muted">{c.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
