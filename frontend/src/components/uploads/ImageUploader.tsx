import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { getErrorMessage } from '@/services/api';
import { uploadImage } from '@/services/endpoints';

interface Props {
  label: string;
  folder: 'avatars' | 'portfolio';
  /** Current image URLs */
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
}

const MAX_MB = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']; // must match the formats the server signs

/** Uploads straight to Cloudinary using a server-signed request. */
export function ImageUploader({ label, folder, value, onChange, max = 1 }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onFile = async (file?: File) => {
    if (!file) return;
    setError('');
    if (!ALLOWED_TYPES.includes(file.type)) return setError('Choose a JPG, PNG or WebP image.');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Images must be under ${MAX_MB} MB.`);
    setBusy(true);
    try {
      const url = await uploadImage(file, folder);
      onChange(max === 1 ? [url] : [...value, url].slice(0, max));
    } catch (e) {
      setError(getErrorMessage(e, 'Upload failed. Please try again.'));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink-soft">{label}</p>
      <div className="flex flex-wrap gap-3">
        {value.map((url) => (
          <div key={url} className="relative h-24 w-24 overflow-hidden rounded-lg border border-line">
            <img src={url} alt="" className="h-full w-full object-cover" />
            <button type="button" aria-label="Remove image" onClick={() => onChange(value.filter((v) => v !== url))}
              className="absolute right-1 top-1 rounded-full bg-ink/80 p-1 text-white"><X className="h-3 w-3" /></button>
          </div>
        ))}
        {value.length < max && (
          <button type="button" onClick={() => input.current?.click()} disabled={busy}
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-xs text-ink-muted hover:border-primary hover:text-primary disabled:opacity-60">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <ImagePlus className="h-5 w-5" aria-hidden />}
            {busy ? 'Uploading' : 'Add image'}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept={ALLOWED_TYPES.join(',')} className="sr-only" aria-label={label} onChange={(e) => onFile(e.target.files?.[0])} />
      {error && <p role="alert" className="mt-1.5 text-sm text-red-600">{error}</p>}
    </div>
  );
}
