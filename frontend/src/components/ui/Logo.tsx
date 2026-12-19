import { Link } from 'react-router-dom';

export function Logo({ to = '/', light = false }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2" aria-label="Fixora home">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
        <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden>
          <path d="M10 9h12v3.5h-8v3h6v3.5h-6V23h-4z" fill="#fff" />
        </svg>
      </span>
      <span className={`font-display text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>Fixora</span>
    </Link>
  );
}
