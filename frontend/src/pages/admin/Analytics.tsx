import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getErrorMessage } from '@/services/api';
import { fetchAdminAnalytics } from '@/services/endpoints';
import { ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

const COLORS: Record<string, string> = { PENDING: '#F59E0B', ACCEPTED: '#4F46E5', IN_PROGRESS: '#06B6D4', COMPLETED: '#10B981', REJECTED: '#EF4444', CANCELLED: '#94A3B8' };
const label = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-xl border border-line bg-white p-5" aria-label={title}><h2 className="mb-4 font-bold">{title}</h2>{children}</section>;
}

export default function Analytics() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.analytics, queryFn: fetchAdminAnalytics });
  if (error) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;
  return (
    <>
      <PageHeading title="Analytics" subtitle="Live figures from the Fixora database for the last 12 months." />
      {isLoading || !data ? <Skeleton className="h-96" /> : (
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="New registrations per month">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.registrations.map((r) => ({ ...r, name: label(r.month) }))}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis allowDecimals={false} width={32} /><Tooltip /><Legend />
                <Bar dataKey="customers" name="Customers" stackId="a" fill="#4F46E5" /><Bar dataKey="providers" name="Providers" stackId="a" fill="#06B6D4" radius={[4, 4, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          </Card>
          <Card title="Bookings per month">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data.bookingsByMonth.map((r) => ({ ...r, name: label(r.month) }))}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis allowDecimals={false} width={32} /><Tooltip /><Legend />
                <Line type="monotone" dataKey="bookings" name="Created" stroke="#4F46E5" strokeWidth={2} dot={false} /><Line type="monotone" dataKey="completed" name="Completed" stroke="#10B981" strokeWidth={2} dot={false} /></LineChart>
            </ResponsiveContainer>
          </Card>
          <Card title="Booking status distribution">
            {data.statusDistribution.length === 0 ? <p className="py-16 text-center text-sm text-ink-muted">No bookings yet.</p> : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart><Pie data={data.statusDistribution.map((s) => ({ name: s.status.replace('_', ' ').toLowerCase(), value: s.count, key: s.status }))} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {data.statusDistribution.map((s) => <Cell key={s.status} fill={COLORS[s.status]} />)}</Pie><Tooltip /><Legend /></PieChart>
              </ResponsiveContainer>
            )}
          </Card>
          <Card title="Recent platform activity">
            {data.activity.length === 0 ? <p className="py-16 text-center text-sm text-ink-muted">No activity yet.</p> : (
              <ul className="divide-y divide-line">
                {data.activity.map((a, i) => <li key={i} className="flex justify-between gap-4 py-2.5 text-sm"><span>{a.text}</span><time className="shrink-0 text-xs text-ink-muted" dateTime={a.at}>{new Date(a.at).toLocaleDateString()}</time></li>)}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
