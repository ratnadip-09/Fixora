import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchMyReviewsPage } from '@/services/endpoints';
import { getErrorMessage } from '@/services/api';
import { Stars } from '@/components/ui/Stars';
import { buttonStyles } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { Pager } from '@/components/ui/DataTable';
import { queryKeys } from '@/services/queryKeys';

export default function MyReviews() {
  const { data, isLoading, error, refetch, page, setPage } = usePagedQuery({ queryKey: queryKeys.myReviewsPage, queryFn: fetchMyReviewsPage });
  return (
    <>
      <PageHeading title="My reviews" subtitle="Reviews you’ve written for completed jobs." />
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <Skeleton className="h-40" />
        : !data?.items.length ? <EmptyState icon={Star} title="No reviews yet" description="After a job is completed you can rate it from the booking page." action={<Link to="/customer/bookings" className={buttonStyles('primary')}>View bookings</Link>} />
        : (
          <ul className="space-y-4">
            {data.items.map((r) => (
              <li key={r.id} className="rounded-xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">{r.booking.service.title} <span className="font-normal text-ink-muted">· {r.provider.businessName}</span></p>
                  <Stars value={r.rating} />
                </div>
                {r.comment && <p className="mt-2 text-sm text-ink-soft">{r.comment}</p>}
                {r.isHidden && <p className="mt-2 text-xs text-amber-700">This review is hidden by a moderator.</p>}
                {r.providerReply && <p className="mt-3 rounded-lg bg-canvas p-3 text-sm"><strong>Provider reply:</strong> {r.providerReply}</p>}
              </li>
            ))}
          </ul>
        )}
      {data && data.pages > 1 && <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />}
    </>
  );
}
