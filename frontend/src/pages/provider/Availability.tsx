import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '@/contexts/ToastContext';
import { getErrorMessage } from '@/services/api';
import { fetchAvailability, saveAvailability } from '@/services/endpoints';
import type { AvailabilityWindow } from '@/types';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/EmptyState';
import { PageHeading } from '@/components/ui/PageHeading';
import { Skeleton } from '@/components/ui/Skeleton';
import { queryKeys } from '@/services/queryKeys';

type Range = { startTime: string; endTime: string };
const DAYS = [{ d: 1, n: 'Monday' }, { d: 2, n: 'Tuesday' }, { d: 3, n: 'Wednesday' }, { d: 4, n: 'Thursday' }, { d: 5, n: 'Friday' }, { d: 6, n: 'Saturday' }, { d: 0, n: 'Sunday' }];
const empty = (): Record<number, Range[]> => ({ 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] });
const DEFAULT: Range = { startTime: '09:00', endTime: '17:00' };

function validate(days: Record<number, Range[]>): string | null {
  for (const { d, n } of DAYS) {
    const rs = [...days[d]].sort((a, b) => a.startTime.localeCompare(b.startTime));
    for (let i = 0; i < rs.length; i++) {
      if (!rs[i].startTime || !rs[i].endTime) return `${n}: enter both start and end times.`;
      if (rs[i].endTime <= rs[i].startTime) return `${n}: end time must be after start time.`;
      if (i > 0 && rs[i].startTime < rs[i - 1].endTime) return `${n}: time ranges can’t overlap.`;
    }
  }
  return null;
}

export default function Availability() {
  const qc = useQueryClient();
  const { notify } = useToast();
  const { data, isLoading, error } = useQuery({ queryKey: queryKeys.availability, queryFn: fetchAvailability });
  const [days, setDays] = useState(empty);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    const next = empty();
    data.windows.forEach((w) => next[w.dayOfWeek].push({ startTime: w.startTime, endTime: w.endTime }));
    setDays(next);
  }, [data]);

  const update = (d: number, fn: (r: Range[]) => Range[]) => setDays((s) => ({ ...s, [d]: fn(s[d]) }));

  const save = async () => {
    const problem = validate(days);
    if (problem) return notify('error', problem);
    const windows: AvailabilityWindow[] = DAYS.flatMap(({ d }) => days[d].map((r) => ({ dayOfWeek: d, ...r })));
    setSaving(true);
    try {
      await saveAvailability(windows);
      await qc.invalidateQueries({ queryKey: queryKeys.availability });
      notify('success', 'Availability saved. Customers can book these times.');
    } catch (e) {
      notify('error', getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorState message={getErrorMessage(error)} />;
  return (
    <>
      <PageHeading title="Availability" subtitle="Set the hours you accept bookings. Times are in your business time zone." />
      {isLoading ? <Skeleton className="h-96" /> : (
        <div className="max-w-2xl rounded-xl border border-line bg-white p-6">
          <p className="mb-5 text-sm text-ink-muted">Time zone: <strong className="text-ink">{data?.timeZone}</strong> · <Link to="/provider/profile" className="font-semibold text-primary hover:underline">change in profile settings</Link></p>
          <ul className="divide-y divide-line">
            {DAYS.map(({ d, n }) => (
              <li key={d} className="flex flex-wrap items-start gap-4 py-4">
                <div className="w-28 pt-2"><span className="text-sm font-semibold">{n}</span></div>
                <div className="min-w-0 flex-1 space-y-2">
                  {days[d].length === 0 && <p className="pt-2 text-sm text-ink-muted">Unavailable</p>}
                  {days[d].map((r, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input type="time" aria-label={`${n} start time`} value={r.startTime} onChange={(e) => update(d, (rs) => rs.map((x, k) => (k === i ? { ...x, startTime: e.target.value } : x)))} className="h-10 rounded-lg border border-line px-2 text-sm" />
                      <span className="text-ink-muted">to</span>
                      <input type="time" aria-label={`${n} end time`} value={r.endTime} onChange={(e) => update(d, (rs) => rs.map((x, k) => (k === i ? { ...x, endTime: e.target.value } : x)))} className="h-10 rounded-lg border border-line px-2 text-sm" />
                      <button type="button" aria-label={`Remove ${n} range`} onClick={() => update(d, (rs) => rs.filter((_, k) => k !== i))} className="rounded-md p-2 text-ink-muted hover:bg-slate-100"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={() => update(d, (rs) => [...rs, rs.length ? { startTime: rs[rs.length - 1].endTime, endTime: '' } : { ...DEFAULT }])}><Plus className="h-4 w-4" aria-hidden />Add hours</Button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-5">
            <Button onClick={save} loading={saving}>Save availability</Button>
            <Button variant="secondary" type="button" onClick={() => setDays((s) => ({ ...s, 2: [...s[1]], 3: [...s[1]], 4: [...s[1]], 5: [...s[1]] }))}>Copy Monday to Tue–Fri</Button>
          </div>
        </div>
      )}
    </>
  );
}
