import { NavLink } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/utils/cn';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** false = page ships in a later development level; shown disabled, never a dead link */
  available: boolean;
}

export function Sidebar({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-1">
      {items.map(({ label, to, icon: Icon, available }) =>
        available ? (
          <NavLink
            key={label}
            to={to}
            end
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                isActive ? 'bg-primary-50 text-primary-700' : 'text-ink-soft hover:bg-slate-100',
              )
            }
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </NavLink>
        ) : (
          <span
            key={label}
            aria-disabled="true"
            title="Coming in a later release"
            className="flex cursor-not-allowed items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400"
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </span>
            <Badge>Soon</Badge>
          </span>
        ),
      )}
    </nav>
  );
}
