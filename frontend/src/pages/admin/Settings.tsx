import { useQuery } from '@tanstack/react-query';
import { getErrorMessage } from '@/services/api';
import { fetchPlatformSettings } from '@/services/endpoints';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

export default function Settings() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: queryKeys.admin.settings, queryFn: fetchPlatformSettings });
  if (error) return <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />;
  const rows = data && [
    ['Minimum notice before a booking', `${data.bookingMinNoticeHours} hours`, 'BOOKING_MIN_NOTICE_HOURS'],
    ['How far ahead customers can book', `${data.bookingMaxAdvanceDays} days`, 'BOOKING_MAX_ADVANCE_DAYS'],
    ['Customer cancellation cut-off (accepted bookings)', `${data.cancelCutoffHours} hours before start`, 'CANCEL_CUTOFF_HOURS'],
    ['Time-slot interval', `${data.slotStepMinutes} minutes`, 'SLOT_STEP_MINUTES'],
  ];
  return (
    <>
      <PageHeading title="Settings" subtitle="The rules currently enforced by the server. Change them with environment variables and redeploy." />
      {isLoading || !rows ? <Skeleton className="h-64" /> : (
        <dl className="max-w-2xl divide-y divide-line rounded-xl border border-line bg-white">
          {rows.map(([k, v, env]) => (
            <div key={env} className="flex flex-wrap items-center justify-between gap-2 p-4"><dt><span className="font-medium">{k}</span><code className="block text-xs text-ink-muted">{env}</code></dt><dd className="font-semibold">{v}</dd></div>
          ))}
          <div className="flex items-center justify-between p-4"><dt className="font-medium">Image uploads (Cloudinary)</dt><dd><Badge tone={data.uploadsEnabled ? 'success' : 'warning'}>{data.uploadsEnabled ? 'configured' : 'not configured'}</Badge></dd></div>
        </dl>
      )}
    </>
  );
}
