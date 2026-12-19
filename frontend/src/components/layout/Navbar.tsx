import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { homeFor } from '@/utils/roles';
import { Logo } from '@/components/ui/Logo';
import { buttonStyles } from '@/components/ui/Button';

const links = [
  { to: '/services', label: 'Services' },
  { to: '/#how-it-works', label: 'How it works' },
  { to: '/#faq', label: 'FAQ' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();

  const auth = user ? (
    <Link to={homeFor(user.role)} className={buttonStyles('primary', 'sm')}>
      Go to dashboard
    </Link>
  ) : (
    <>
      <Link to="/login" className={buttonStyles('ghost', 'sm')}>
        Sign in
      </Link>
      <Link to="/register" className={buttonStyles('primary', 'sm')}>
        Create account
      </Link>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between">
        <div className="flex items-center gap-10">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className="text-sm font-medium text-ink-soft hover:text-primary">
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="hidden items-center gap-2 md:flex">{auth}</div>
        <button
          className="rounded-lg p-2 text-ink md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-line bg-white px-4 pb-4 md:hidden" onClick={() => setOpen(false)}>
          <nav aria-label="Mobile" className="flex flex-col py-2">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className="rounded-md px-2 py-3 text-sm font-medium text-ink-soft">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex gap-2">{auth}</div>
        </div>
      )}
    </header>
  );
}
