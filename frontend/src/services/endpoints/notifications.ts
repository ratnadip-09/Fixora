// In-app notifications.
import type { PageOf, AppNotification } from '@/types';
import { api } from '../api';
import { fetchPage } from './paging';
import { data } from './unwrap';

export const fetchNotifications = () => data(api.get<{ items: AppNotification[]; unread: number }>('/notifications'));
export const markNotificationRead = (id: string) => api.patch(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => api.post('/notifications/read-all');
export const fetchNotificationsPage = (page: number) =>
  fetchPage<AppNotification>('/notifications', 'items', page) as Promise<PageOf<AppNotification> & { unread: number }>;
