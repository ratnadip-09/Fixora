import { Star } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Stars({ value, size = 'h-4 w-4' }: { value: number; size?: string }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex">
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} aria-hidden className={cn(size, i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />)}
    </span>
  );
}

/** Accessible star picker (radio group). */
export function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Rating" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} ${i === 1 ? 'star' : 'stars'}`} onClick={() => onChange(i)} className="rounded p-0.5">
          <Star className={cn('h-7 w-7', i <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300 hover:text-amber-300')} aria-hidden />
        </button>
      ))}
    </div>
  );
}
