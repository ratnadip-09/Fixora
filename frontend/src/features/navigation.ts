import {
  LayoutDashboard, Search, CalendarCheck, Heart, Bell, Star, User, Settings, Briefcase, PlusCircle, Inbox,
  CalendarClock, Clock, Wallet, Users, ShieldCheck, Tags, ClipboardList, MessageSquareWarning, BarChart3,
} from 'lucide-react';
import type { NavItem } from '@/components/layout/Sidebar';
import type { Role } from '@/types';

export const navByRole: Record<Role, NavItem[]> = {
  CUSTOMER: [
    { label: 'Overview', to: '/customer', icon: LayoutDashboard, available: true },
    { label: 'Find services', to: '/services', icon: Search, available: true },
    { label: 'My bookings', to: '/customer/bookings', icon: CalendarCheck, available: false },
    { label: 'Favorites', to: '/customer/favorites', icon: Heart, available: false },
    { label: 'Notifications', to: '/customer/notifications', icon: Bell, available: false },
    { label: 'Reviews', to: '/customer/reviews', icon: Star, available: false },
    { label: 'Profile', to: '/customer/profile', icon: User, available: false },
    { label: 'Settings', to: '/customer/settings', icon: Settings, available: false },
  ],
  PROVIDER: [
    { label: 'Overview', to: '/provider', icon: LayoutDashboard, available: true },
    { label: 'My services', to: '/provider/services', icon: Briefcase, available: false },
    { label: 'Add service', to: '/provider/services/new', icon: PlusCircle, available: false },
    { label: 'Booking requests', to: '/provider/requests', icon: Inbox, available: false },
    { label: 'Appointments', to: '/provider/appointments', icon: CalendarClock, available: false },
    { label: 'Availability', to: '/provider/availability', icon: Clock, available: false },
    { label: 'Earnings', to: '/provider/earnings', icon: Wallet, available: false },
    { label: 'Reviews', to: '/provider/reviews', icon: Star, available: false },
    { label: 'Notifications', to: '/provider/notifications', icon: Bell, available: false },
    { label: 'Profile settings', to: '/provider/profile', icon: Settings, available: false },
  ],
  ADMIN: [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard, available: true },
    { label: 'Users', to: '/admin/users', icon: Users, available: false },
    { label: 'Provider verification', to: '/admin/verification', icon: ShieldCheck, available: false },
    { label: 'Categories', to: '/admin/categories', icon: Tags, available: false },
    { label: 'Services', to: '/admin/services', icon: Briefcase, available: false },
    { label: 'Bookings', to: '/admin/bookings', icon: ClipboardList, available: false },
    { label: 'Reviews', to: '/admin/reviews', icon: Star, available: false },
    { label: 'Complaints', to: '/admin/complaints', icon: MessageSquareWarning, available: false },
    { label: 'Analytics', to: '/admin/analytics', icon: BarChart3, available: false },
    { label: 'Settings', to: '/admin/settings', icon: Settings, available: false },
  ],
};
