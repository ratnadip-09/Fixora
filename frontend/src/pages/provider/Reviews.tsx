import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { fetchProviderReviewsPage, replyToReview } from '@/services/endpoints';
import type { ProviderReview } from '@/types';
import { Stars } from '@/components/ui/Stars';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Textarea } from '@/components/ui/Field';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { Pager } from '@/components/ui/DataTable';
import { queryKeys } from '@/services/queryKeys';

function ReviewItem({ r }: { r: ProviderReview }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(r.providerReply ?? '');
  const reply = useMutation({
    mutationFn: () => replyToReview(r.id, text),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.providerReviews }); setOpen(false); notify('success', 'Reply posted.'); },
    onError: (e) => notify('error', getErrorMessage(e)),
  });
  return (
    <li className="rounded-xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">{r.customer.name} <span className="font-normal text-ink-muted">· {r.booking.service.title}</span></p>
        <Stars value={r.rating} />
      </div>
      {r.comment && <p className="mt-2 text-sm text-ink-soft">{r.comment}</p>}
      {r.providerReply && !open && <p className="mt-3 rounded-lg bg-canvas p-3 text-sm"><strong>Your reply:</strong> {r.providerReply}</p>}
      {open ? (
        <div className="mt-3 space-y-2">
          <Textarea label="Your reply (public)" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
          <div className="flex gap-2"><Button size="sm" onClick={() => reply.mutate()} loading={reply.isPending} disabled={!text.trim()}>Post reply</Button><Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button></div>
        </div>
      ) : (
        <Button className="mt-3" size="sm" variant="secondary" onClick={() => setOpen(true)}>{r.providerReply ? 'Edit reply' : 'Reply'}</Button>
      )}
    </li>
  );
}

export default function ProviderReviews() {
  const { data, isLoading, error, refetch, page, setPage } = usePagedQuery({ queryKey: queryKeys.providerReviewsPage, queryFn: fetchProviderReviewsPage });
  return (
    <>
      <PageHeading title="Reviews" subtitle="What customers say about your work." />
      {error ? <ErrorState message={getErrorMessage(error)} onRetry={() => refetch()} />
        : isLoading ? <Skeleton className="h-40" />
        : !data?.items.length ? <EmptyState icon={Star} title="No reviews yet" description="Reviews appear here after customers rate completed jobs." />
        : <ul className="space-y-4">{data.items.map((r) => <ReviewItem key={r.id} r={r} />)}</ul>}
      {data && data.pages > 1 && <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />}
    </>
  );
}
