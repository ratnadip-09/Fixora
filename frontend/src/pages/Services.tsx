import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LocateFixed, Search, SearchX } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { fetchCategories, searchServices } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { ServiceCard } from '@/components/services/ServiceCard';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Field';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

const KEYS = ['q', 'category', 'city', 'minPrice', 'maxPrice', 'minRating', 'lat', 'lng', 'radiusKm', 'sort', 'page'] as const;

export default function Services() {
  const [params, setParams] = useSearchParams();
  const { notify } = useToast();
  const get = (k: string) => params.get(k) ?? '';
  const [form, setForm] = useState(() => Object.fromEntries(KEYS.map((k) => [k, get(k)])));
  const [locating, setLocating] = useState(false);

  // keep the form in sync when the URL changes (back button, landing-page search)
  useEffect(() => setForm(Object.fromEntries(KEYS.map((k) => [k, params.get(k) ?? '']))), [params]);

  const categories = useQuery({ queryKey: queryKeys.categories, queryFn: fetchCategories });
  const apiParams = Object.fromEntries(KEYS.map((k) => [k, params.get(k) || undefined]).filter(([, v]) => v));
  const results = useQuery({
    queryKey: queryKeys.search(params.toString()),
    queryFn: () => searchServices(apiParams),
    placeholderData: (prev) => prev,
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const push = (next: Record<string, string>) => {
    const clean = Object.fromEntries(Object.entries(next).filter(([, v]) => v));
    setParams(clean);
  };
  const apply = (e: FormEvent) => {
    e.preventDefault();
    push({ ...form, page: '' });
  };
  const nearMe = () => {
    if (!navigator.geolocation) return notify('error', 'Your browser does not support location.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        push({ ...form, lat: pos.coords.latitude.toFixed(5), lng: pos.coords.longitude.toFixed(5), radiusKm: form.radiusKm || '25', sort: 'distance', page: '' });
      },
      () => {
        setLocating(false);
        notify('error', 'We couldn’t get your location. Allow access or search by city instead.');
      },
      { timeout: 10000 },
    );
  };

  const usingLocation = !!params.get('lat');
  const data = results.data;
  const page = Number(get('page') || 1);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-extrabold">Find a local professional</h1>
      <p className="mt-1 text-ink-muted">Only verified providers are listed.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[18rem_1fr]">
        <form onSubmit={apply} className="space-y-4 self-start rounded-xl border border-line bg-white p-5" aria-label="Filters">
          <Input label="Search" placeholder="Leak repair, AC service…" value={form.q} onChange={(e) => set('q', e.target.value)} />
          <Select label="Category" value={form.category} onChange={(e) => set('category', e.target.value)}>
            <option value="">All categories</option>
            {categories.data?.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </Select>
          <Input label="City" value={form.city} onChange={(e) => set('city', e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Min price" type="number" min={0} value={form.minPrice} onChange={(e) => set('minPrice', e.target.value)} />
            <Input label="Max price" type="number" min={0} value={form.maxPrice} onChange={(e) => set('maxPrice', e.target.value)} />
          </div>
          <Select label="Minimum rating" value={form.minRating} onChange={(e) => set('minRating', e.target.value)}>
            <option value="">Any rating</option>
            {[4.5, 4, 3.5, 3].map((r) => <option key={r} value={r}>{r}+ stars</option>)}
          </Select>
          <div className="rounded-lg bg-canvas p-3">
            <Button type="button" variant="secondary" size="sm" className="w-full" onClick={nearMe} loading={locating}>
              <LocateFixed className="h-4 w-4" aria-hidden />{usingLocation ? 'Update my location' : 'Use my location'}
            </Button>
            {usingLocation && (
              <div className="mt-3 space-y-2">
                <Select label="Within" value={form.radiusKm || '25'} onChange={(e) => set('radiusKm', e.target.value)}>
                  {[5, 10, 25, 50, 100].map((r) => <option key={r} value={r}>{r} km</option>)}
                </Select>
                <button type="button" className="text-xs font-semibold text-primary hover:underline"
                  onClick={() => push({ ...form, lat: '', lng: '', radiusKm: '', sort: form.sort === 'distance' ? '' : form.sort, page: '' })}>
                  Stop using my location
                </button>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1"><Search className="h-4 w-4" aria-hidden />Apply</Button>
            <Button type="button" variant="ghost" onClick={() => setParams({})}>Clear</Button>
          </div>
        </form>

        <section aria-live="polite">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted">{data ? `${data.total} ${data.total === 1 ? 'service' : 'services'} found` : ' '}</p>
            <div className="w-48">
              <Select label="Sort by" value={get('sort') || 'relevance'} onChange={(e) => push({ ...form, sort: e.target.value, page: '' })}>
                <option value="relevance">{usingLocation ? 'Nearest' : 'Newest'}</option>
                <option value="rating">Highest rated</option>
                <option value="price_asc">Price: low to high</option>
                <option value="price_desc">Price: high to low</option>
                {usingLocation && <option value="distance">Distance</option>}
              </Select>
            </div>
          </div>

          {results.error ? (
            <ErrorState message={getErrorMessage(results.error)} onRetry={() => results.refetch()} />
          ) : results.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-52" />)}</div>
          ) : data && data.items.length === 0 ? (
            <EmptyState icon={SearchX} title="No services match your search" description="Try removing a filter, widening the distance, or searching a different word." />
          ) : (
            <>
              <ul className="relative grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {data?.items.map((i) => <ServiceCard key={i.id} item={i} />)}
              </ul>
              {pages > 1 && (
                <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-3">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => push({ ...form, page: String(page - 1) })}>Previous</Button>
                  <span className="text-sm text-ink-muted">Page {page} of {pages}</span>
                  <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => push({ ...form, page: String(page + 1) })}>Next</Button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
