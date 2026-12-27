import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { createReview } from '@/services/endpoints';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { StarInput } from '@/components/ui/Stars';
import { queryKeys } from '@/services/queryKeys';

export function ReviewForm({ bookingId }: { bookingId: string }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!rating) return setError('Choose a star rating.');
    setError('');
    setBusy(true);
    try {
      await createReview({ bookingId, rating, comment: comment || undefined });
      await Promise.all([qc.invalidateQueries({ queryKey: queryKeys.bookings.all }), qc.invalidateQueries({ queryKey: queryKeys.myReviews })]);
      notify('success', 'Thanks! Your review has been posted.');
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="rate" className="mt-6 space-y-3 rounded-xl border border-line bg-white p-5">
      <h2 id="rate" className="text-lg font-bold">How did it go?</h2>
      <StarInput value={rating} onChange={setRating} />
      <Textarea label="Your review (optional)" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button onClick={submit} loading={busy}>Post review</Button>
    </section>
  );
}
