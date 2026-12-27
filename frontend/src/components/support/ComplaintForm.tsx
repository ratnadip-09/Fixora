import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { createComplaint } from '@/services/endpoints';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';

/** "Report a problem" – sends a complaint about a booking to the Fixora admins. */
export function ComplaintForm({ bookingId }: { bookingId: string }) {
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>Report a problem</Button>;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await createComplaint({ bookingId, subject, description });
      notify('success', 'Report sent. Our team will review it and update you.');
      setOpen(false); setSubject(''); setDescription('');
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-white p-5">
      <h2 className="font-bold">Report a problem</h2>
      <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} />
      <Textarea label="What happened?" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button onClick={submit} loading={busy} disabled={subject.trim().length < 3 || description.trim().length < 10}>Send report</Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}
