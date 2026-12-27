// In-app notifications.
import type { AppNotification } from '@/types';
import { api } from '../api';
import { data } from './unwrap';

export const fetchNotifications = () => data(api.get<{ items: AppNotification[]; unread: number }>('/notifications'));
export const markNotificationRead = (id: string) => api.patch(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => api.post('/notifications/read-all');
