import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, LogOut, Menu, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchNotifications } from '@/services/endpoints';
import { useRealtime } from '@/hooks/useRealtime';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { navByRole } from '@/features/navigation';
import { VerifyEmailBanner } from '@/components/account/VerifyEmailBanner';
import { Sidebar } from '@/components/layout/Sidebar';
import { Logo } from '@/components/ui/Logo';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { queryKeys } from '@/services/queryKeys';

const roleLabel = { CUSTOMER: 'Customer', PROVIDER: 'Provider', ADMIN: 'Admin' } as const;

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const hasBell = user?.role === 'CUSTOMER' || user?.role === 'PROVIDER';
  const notifications = useQuery({ queryKey: queryKeys.notifications, queryFn: fetchNotifications, enabled: hasBell, refetchInterval: 60_000 });
  useRealtime(hasBell && !!user);
  const unread = notifications.data?.unread ?? 0;
  if (!user) return null;

  const onLogout = async () => {
    await logout().catch(() => undefined);
    notify('success', 'You have been signed out.');
    navigate('/', { replace: true });
  };

  const sidebar = (
    <>
      <div className="mb-6 hidden px-3 lg:block"><Logo /></div>
      <Sidebar items={navByRole[user.role]} onNavigate={() => setOpen(false)} />
    </>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="hidden border-r border-line bg-white p-4 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-white p-4 shadow-lift">
            <div className="mb-4 flex items-center justify-between px-3">
              <Logo />
              <button aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <Sidebar items={navByRole[user.role]} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-line bg-white px-4 sm:px-6">
          <button className="rounded-lg p-2 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-3">
            {hasBell && (
              <Link to={`/${user.role.toLowerCase()}/notifications`} className="relative rounded-lg p-2 text-ink-soft hover:bg-slate-100"
                aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
                <Bell className="h-5 w-5" aria-hidden />
                {unread > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
              </Link>
            )}
            <div className="text-right">
              <p className="text-sm font-semibold leading-tight">{user.name}</p>
              <Badge tone="primary">{roleLabel[user.role]}</Badge>
            </div>
            <Button variant="secondary" size="sm" onClick={onLogout}>
              <LogOut className="h-4 w-4" aria-hidden /> Sign out
            </Button>
          </div>
        </header>
        {user.emailVerificationPending && <VerifyEmailBanner email={user.email} />}
        <main className="flex-1 p-4 sm:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
