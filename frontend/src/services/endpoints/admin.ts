// Administration.
import type { AdminAnalytics, AdminBooking, AdminComplaint, AdminReview, AdminService, AdminUser, Paged, PlatformSettings, ComplaintStatus, AdminCategory, AdminProvider, AdminStats, VerificationStatus } from '@/types';
import { api } from '../api';
import { data } from './unwrap';

export const fetchAdminAnalytics = () => data(api.get<AdminAnalytics>('/admin/analytics'));
export const fetchPlatformSettings = () => data(api.get<PlatformSettings>('/admin/settings'));
type P = Record<string, string | number | undefined>;
export const fetchAdminUsers = (params: P) => data(api.get<Paged<AdminUser>>('/admin/users', { params }));
export const setUserStatus = (id: string, status: 'ACTIVE' | 'SUSPENDED') => api.patch(`/admin/users/${id}/status`, { status });
export const fetchAdminServices = (params: P) => data(api.get<Paged<AdminService>>('/admin/services', { params }));
export const setServiceActive = (id: string, isActive: boolean) => api.patch(`/admin/services/${id}`, { isActive });
export const fetchAdminBookings = (params: P) => data(api.get<Paged<AdminBooking>>('/admin/bookings', { params }));
export const fetchAdminReviews = (params: P) => data(api.get<Paged<AdminReview>>('/admin/reviews', { params }));
export const setReviewHidden = (id: string, isHidden: boolean) => api.patch(`/admin/reviews/${id}`, { isHidden });
export const fetchAdminComplaints = (params: P) => data(api.get<Paged<AdminComplaint>>('/admin/complaints', { params }));
export const updateComplaint = (id: string, body: { status: ComplaintStatus; adminResponse?: string }) => api.patch(`/admin/complaints/${id}`, body);
export const fetchAdminStats = () => data(api.get<AdminStats>('/admin/stats'));
export const fetchAdminCategories = () => data(api.get<{ categories: AdminCategory[] }>('/admin/categories')).then((d) => d.categories);
export const createCategory = (body: { name: string; description: string }) => data(api.post('/admin/categories', body));
export const updateCategory = (id: string, body: Partial<{ name: string; description: string; isActive: boolean }>) => data(api.patch(`/admin/categories/${id}`, body));
export const fetchAdminProviders = (status?: VerificationStatus) =>
  data(api.get<{ providers: AdminProvider[] }>('/admin/providers', { params: { status } })).then((d) => d.providers);
export const setVerification = (id: string, status: VerificationStatus, note?: string) =>
  data(api.patch(`/admin/providers/${id}/verification`, { status, note }));
