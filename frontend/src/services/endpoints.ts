import type { AdminStats, Category, User } from '@/types';
import { api } from './api';

export const fetchCategories = () => api.get<{ categories: Category[] }>('/categories').then((r) => r.data.categories);
export const fetchAdminStats = () => api.get<AdminStats>('/admin/stats').then((r) => r.data);
export const fetchMe = () => api.get<{ user: User }>('/auth/me').then((r) => r.data.user);
