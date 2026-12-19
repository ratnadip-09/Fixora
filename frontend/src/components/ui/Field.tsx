import { forwardRef, useId, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

const base = 'w-full rounded-lg border bg-white px-3.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';

function Wrap({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-soft">{label}</label>
      {children}
      {error ? <p id={`${id}-err`} className="mt-1.5 text-sm text-red-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string }>(
  ({ label, error, hint, className, ...rest }, ref) => {
    const id = useId();
    return (
      <Wrap id={id} label={label} error={error} hint={hint}>
        <textarea ref={ref} id={id} rows={4} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          className={cn(base, 'py-2.5', error ? 'border-red-500' : 'border-line', className)} {...rest} />
      </Wrap>
    );
  },
);
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string }>(
  ({ label, error, hint, className, children, ...rest }, ref) => {
    const id = useId();
    return (
      <Wrap id={id} label={label} error={error} hint={hint}>
        <select ref={ref} id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          className={cn(base, 'h-11', error ? 'border-red-500' : 'border-line', className)} {...rest}>
          {children}
        </select>
      </Wrap>
    );
  },
);
Select.displayName = 'Select';
