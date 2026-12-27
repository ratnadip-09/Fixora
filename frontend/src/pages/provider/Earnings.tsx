import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getErrorMessage } from '@/services/api';
import { fetchProviderAnalytics } from '@/services/endpoints';
import { formatPrice } from '@/utils/format';
import { ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

const label = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });

export default function Earnings() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.providerAnalytics, queryFn: fetchProviderAnalytics });
  if (error) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;
  const months = data?.months.map((m) => ({ ...m, name: label(m.month) }));
  const empty = data && data.last12Earnings === 0 && data.months.every((m) => m.bookings === 0);

  return (
    <>
      <PageHeading title="Earnings" subtitle="Based on completed jobs over the last 12 months." />
      {isLoading ? <Skeleton className="h-96" /> : data && (
        <>
          <dl className="grid gap-4 sm:grid-cols-3">
            {[['This month', formatPrice(data.thisMonthEarnings)], ['Last 12 months', formatPrice(data.last12Earnings)], ['Average job value', formatPrice(data.averageJobValue)]].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line bg-white p-5"><dt className="text-sm text-ink-muted">{k}</dt><dd className="mt-1 font-display text-3xl font-extrabold">{v}</dd></div>
            ))}
          </dl>
          {empty ? <p className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-ink-muted">Charts will appear once you have bookings.</p> : (
            <div className="mt-8 grid gap-6 xl:grid-cols-2">
              <section className="rounded-xl border border-line bg-white p-5" aria-label="Monthly earnings chart">
                <h2 className="mb-4 font-bold">Monthly earnings</h2>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={months}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis width={60} /><Tooltip formatter={(v: number) => formatPrice(v)} /><Bar dataKey="earnings" name="Earnings" fill="#4F46E5" radius={[4, 4, 0, 0]} /></BarChart>
                </ResponsiveContainer>
              </section>
              <section className="rounded-xl border border-line bg-white p-5" aria-label="Monthly bookings chart">
                <h2 className="mb-4 font-bold">Monthly bookings</h2>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={months}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis allowDecimals={false} width={40} /><Tooltip />
                    <Line type="monotone" dataKey="bookings" name="Bookings" stroke="#06B6D4" strokeWidth={2} dot={false} /><Line type="monotone" dataKey="completed" name="Completed" stroke="#4F46E5" strokeWidth={2} dot={false} /></LineChart>
                </ResponsiveContainer>
              </section>
            </div>
          )}
        </>
      )}
    </>
  );
}
