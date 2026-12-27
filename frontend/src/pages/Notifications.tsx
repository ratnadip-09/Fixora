import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { fetchNotificationsPage, markAllNotificationsRead, markNotificationRead } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import type { AppNotification } from '@/types';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { Pager } from '@/components/ui/DataTable';
import { queryKeys } from '@/services/queryKeys';

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} h ago`;
  return new Date(iso).toLocaleDateString();
};

export default function Notifications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch, page, setPage } = usePagedQuery({ queryKey: queryKeys.notificationsPage, queryFn: fetchNotificationsPage, refetchInterval: 30_000 });
  const refresh = () => qc.invalidateQueries({ queryKey: queryKeys.notifications });
  const readOne = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh });

  const open = (n: AppNotification) => {
    if (!n.isRead) readOne.mutate(n.id);
    if (n.data?.bookingId) navigate(user?.role === 'PROVIDER' ? '/provider/appointments' : `/customer/bookings/${n.data.bookingId}`);
  };

  return (
    <>
      <PageHeading title="Notifications" subtitle={data ? `${data.unread} unread` : undefined}
        action={<Button variant="secondary" size="sm" disabled={!data?.unread} loading={readAll.isPending} onClick={() => readAll.mutate()}>Mark all as read</Button>} />
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        : !data?.items.length ? <EmptyState icon={BellOff} title="You’re all caught up" description="Booking updates and other alerts will appear here." />
        : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-white">
            {data.items.map((n) => (
              <li key={n.id}>
                <button onClick={() => open(n)} className={cn('flex w-full items-start gap-3 p-4 text-left hover:bg-slate-50', !n.isRead && 'bg-primary-50/40')}>
                  <Bell className={cn('mt-0.5 h-4 w-4 shrink-0', n.isRead ? 'text-slate-400' : 'text-primary')} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-sm', !n.isRead && 'font-semibold')}>{n.title}{!n.isRead && <span className="sr-only"> (unread)</span>}</span>
                    <span className="block text-sm text-ink-muted">{n.message}</span>
                  </span>
                  <span className="shrink-0 text-xs text-ink-muted">{ago(n.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      {data && data.pages > 1 && <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />}
    </>
  );
}
