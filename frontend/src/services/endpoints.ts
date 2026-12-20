
import type {
  AdminAnalytics, AdminBooking, AdminComplaint, AdminReview, AdminService, AdminUser, FavoriteProvider, MyReview, Paged, PlatformSettings,
  ProviderAnalytics, ProviderReview, ComplaintStatus, Role,
  AdminCategory, AdminProvider, AdminStats, AppNotification, AvailabilityWindow, Booking, Category, CustomerSummary, MyService,
  ProviderSummary2, SlotsResponse, ProviderProfile, PublicProvider,
  SearchItem, SearchResult, User, VerificationStatus,
} from '@/types';
import { api } from './api';

const data = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data);

// Public
export const fetchCategories = () =>
  data(api.get<{ categories: Category[] }>('/categories')).then((d) => d.categories);

export const searchServices = (params: Record<string, string | number | undefined>) =>
  data(api.get<SearchResult>('/search', { params }));

export const fetchService = (id: string) =>
  data(api.get<{ service: SearchItem }>(`/services/${id}`)).then((d) => d.service);

export const fetchProvider = (id: string) =>
  data(api.get<{ provider: PublicProvider }>(`/providers/${id}`)).then((d) => d.provider);

// Account
export const fetchMe = () =>
  data(api.get<{ user: User }>('/auth/me')).then((d) => d.user);

export const updateMe = (body: { name?: string; phone?: string; avatarUrl?: string }) =>
  data(api.patch<{ user: User }>('/users/me', body)).then((d) => d.user);

export const changePassword = (body: { currentPassword: string; newPassword: string }) =>
  data(api.post<{ user: User; accessToken: string }>('/auth/change-password', body));

// Provider workspace
export const fetchMyProfile = () =>
  data(api.get<{ profile: ProviderProfile }>('/provider/profile')).then((d) => d.profile);

export const updateMyProfile = (body: Partial<Omit<ProviderProfile, 'id' | 'verificationStatus' | 'verificationNote'>>) =>
  data(api.patch<{ profile: ProviderProfile }>('/provider/profile', body)).then((d) => d.profile);

export const fetchMyServices = () =>
  data(api.get<{ services: MyService[] }>('/provider/services')).then((d) => d.services);

export const fetchMyService = (id: string) =>
  data(api.get<{ service: MyService }>(`/provider/services/${id}`)).then((d) => d.service);

export type ServicePayload = Pick<
  MyService,
  'categoryId' | 'title' | 'description' | 'basePrice' | 'priceUnit' | 'durationMinutes'
> & { isActive?: boolean };

export const createService = (body: ServicePayload) =>
  data(api.post<{ service: MyService }>('/provider/services', body));

export const updateService = (id: string, body: Partial<ServicePayload>) =>
  data(api.patch<{ service: MyService }>(`/provider/services/${id}`, body));

export const deleteService = (id: string) => api.delete(`/provider/services/${id}`);

// Booking
export const fetchSlots = (serviceId: string, date: string) =>
  data(api.get<SlotsResponse>(`/services/${serviceId}/slots`, { params: { date } }));

export interface CreateBookingPayload {
  serviceId: string;
  startsAt: string;
  address: {
    line1: string;
    line2?: string;
    city: string;
    state?: string;
    postalCode?: string;
  };
  notes?: string;
}

export const createBooking = (body: CreateBookingPayload) =>
  data(api.post<{ booking: Booking }>('/bookings', body)).then((d) => d.booking);

export type Viewer = 'customer' | 'provider';

const base = (v: Viewer) => (v === 'customer' ? '/bookings' : '/provider/bookings');

export const fetchBookings = (
  v: Viewer,
  params: { scope?: 'upcoming' | 'past' | 'all'; status?: string; limit?: number } = {}
) =>
  data(api.get<{ bookings: Booking[] }>(base(v), { params })).then((d) => d.bookings);

export const fetchBooking = (id: string) =>
  data(api.get<{ booking: Booking }>(`/bookings/${id}`)).then((d) => d.booking);

export const bookingAction = (
  id: string,
  body: {
    action: 'accept' | 'reject' | 'start' | 'complete' | 'cancel';
    reason?: string;
    finalPrice?: number;
  }
) =>
  data(api.patch<{ booking: Booking }>(`/bookings/${id}/status`, body)).then((d) => d.booking);

export const fetchCustomerSummary = () => data(api.get<CustomerSummary>('/bookings/summary'));

export const fetchProviderSummary = () =>
  data(api.get<ProviderSummary2>('/provider/bookings/summary'));

export const fetchAvailability = () =>
  data(api.get<{ timeZone: string; windows: AvailabilityWindow[] }>('/provider/availability'));

export const saveAvailability = (windows: AvailabilityWindow[]) =>
  data(api.put<{ timeZone: string; windows: AvailabilityWindow[] }>('/provider/availability', { windows }));

// Notifications
export const fetchNotifications = () =>
  data(api.get<{ items: AppNotification[]; unread: number }>('/notifications'));

export const markNotificationRead = (id: string) =>
  api.patch(`/notifications/${id}/read`);

export const markAllNotificationsRead = () =>
  api.post('/notifications/read-all');

// Reviews, favorites, complaints, analytics
export const createReview = (body: { bookingId: string; rating: number; comment?: string }) =>
  data(api.post('/reviews', body));

export const fetchMyReviews = () =>
  data(api.get<{ reviews: MyReview[] }>('/reviews/mine')).then((d) => d.reviews);

export const fetchProviderReviews = () =>
  data(api.get<{ reviews: ProviderReview[] }>('/provider/reviews')).then((d) => d.reviews);

export const replyToReview = (id: string, reply: string) =>
  api.post(`/provider/reviews/${id}/reply`, { reply });

export const fetchFavorites = () =>
  data(api.get<{ providers: FavoriteProvider[] }>('/favorites')).then((d) => d.providers);

export const addFavorite = (providerId: string) =>
  api.put(`/favorites/${providerId}`);

export const removeFavorite = (providerId: string) =>
  api.delete(`/favorites/${providerId}`);

export const createComplaint = (body: { bookingId?: string; subject: string; description: string }) =>
  data(api.post('/complaints', body));

export const fetchProviderAnalytics = () =>
  data(api.get<ProviderAnalytics>('/provider/analytics'));

// Admin management
export const fetchAdminAnalytics = () =>
  data(api.get<AdminAnalytics>('/admin/analytics'));

export const fetchPlatformSettings = () =>
  data(api.get<PlatformSettings>('/admin/settings'));

type P = Record<string, string | number | undefined>;

export const fetchAdminUsers = (params: P) =>
  data(api.get<Paged<AdminUser>>('/admin/users', { params }));

export const setUserStatus = (id: string, status: 'ACTIVE' | 'SUSPENDED') =>
  api.patch(`/admin/users/${id}/status`, { status });

export const fetchAdminServices = (params: P) =>
  data(api.get<Paged<AdminService>>('/admin/services', { params }));

export const setServiceActive = (id: string, isActive: boolean) =>
  api.patch(`/admin/services/${id}`, { isActive });

export const fetchAdminBookings = (params: P) =>
  data(api.get<Paged<AdminBooking>>('/admin/bookings', { params }));

export const fetchAdminReviews = (params: P) =>
  data(api.get<Paged<AdminReview>>('/admin/reviews', { params }));

export const setReviewHidden = (id: string, isHidden: boolean) =>
  api.patch(`/admin/reviews/${id}`, { isHidden });

export const fetchAdminComplaints = (params: P) =>
  data(api.get<Paged<AdminComplaint>>('/admin/complaints', { params }));

export const updateComplaint = (
  id: string,
  body: { status: ComplaintStatus; adminResponse?: string }
) =>
  api.patch(`/admin/complaints/${id}`, body);

export type { Role };

// Admin
export const fetchAdminStats = () =>
  data(api.get<AdminStats>('/admin/stats'));

export const fetchAdminCategories = () =>
  data(api.get<{ categories: AdminCategory[] }>('/admin/categories')).then((d) => d.categories);

export const createCategory = (body: { name: string; description: string }) =>
  data(api.post('/admin/categories', body));

export const updateCategory = (
  id: string,
  body: Partial<{ name: string; description: string; isActive: boolean }>
) =>
  data(api.patch(`/admin/categories/${id}`, body));

export const fetchAdminProviders = (status?: VerificationStatus) =>
  data(api.get<{ providers: AdminProvider[] }>('/admin/providers', { params: { status } }))
    .then((d) => d.providers);

export const setVerification = (id: string, status: VerificationStatus, note?: string) =>
  data(api.patch(`/admin/providers/${id}/verification`, { status, note }));

// Uploads (signed direct upload to Cloudinary)
export async function uploadImage(
  file: File,
  folder: 'avatars' | 'portfolio' | 'categories'
): Promise<string> {
  const sig = await data(
    api.post<{
      cloudName: string;
      apiKey: string;
      timestamp: number;
      signature: string;
      folder: string;
    }>('/uploads/signature', { folder })
  );

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
    {
      method: 'POST',
      body: form,
    }
  );

  if (!res.ok) {
    let message = 'Image upload failed';

    try {
      const error = await res.json();
      message = error.error?.message || message;
    } catch {
      // Keep the default message if the response isn't valid JSON.
    }

    throw new Error(message);
  }

  const result = await res.json();

  if (!result.secure_url) {
    throw new Error('Cloudinary did not return a secure image URL');
  }

  return result.secure_url as string;
}
