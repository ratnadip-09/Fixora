import { Clock, MapPin, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SearchItem } from '@/types';
import { formatDuration, formatPrice } from '@/utils/format';

export function ServiceCard({ item }: { item: SearchItem }) {
  const { provider: p } = item;
  return (
    <li className="flex flex-col rounded-xl border border-line bg-white p-5 transition-colors hover:border-primary">
      <p className="text-xs font-semibold text-primary-700">{item.category.name}</p>
      <h2 className="mt-1 text-lg font-bold leading-snug">
        <Link to={`/services/${item.id}`} className="after:absolute after:inset-0 hover:underline">{item.title}</Link>
      </h2>
      <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{item.description}</p>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <p className="font-display text-xl font-extrabold">{formatPrice(item.basePrice)}<span className="ml-1 text-xs font-medium text-ink-muted">{item.priceUnit === 'HOURLY' ? '/ hour' : 'per job'}</span></p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted"><Clock className="h-3 w-3" aria-hidden />{formatDuration(item.durationMinutes)}</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
        <span className="truncate font-medium">{p.businessName}</span>
        <span className="flex shrink-0 items-center gap-3 text-xs text-ink-muted">
          {p.ratingCount > 0 ? <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />{p.ratingAvg.toFixed(1)} ({p.ratingCount})</span> : <span>New</span>}
          {(item.distanceKm !== null || p.city) && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{item.distanceKm !== null ? `${item.distanceKm} km` : p.city}</span>}
        </span>
      </div>
    </li>
  );
}
