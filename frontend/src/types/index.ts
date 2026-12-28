export type Role = 'CUSTOMER' | 'PROVIDER' | 'ADMIN';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  avatarUrl: string | null;
  role: Role;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  /** true when the address is unconfirmed and the server can send the email */
  emailVerificationPending?: boolean;
  providerProfile: {
    id: string;
    businessName: string;
    verificationStatus: VerificationStatus;
    verificationNote: string | null;
  } | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
}

export interface AdminStats {
  bookings: number;
  completedBookings: number;
  pendingBookings: number;
  customers: number;
  providers: number;
  verifiedProviders: number;
  unverifiedProviders: number;
  pendingProviders: number;
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
}

export type PriceUnit = 'FIXED' | 'HOURLY';

export interface ProviderSummary {
  id: string;
  businessName: string;
  city: string | null;
  serviceRadiusKm: number;
  ratingAvg: number;
  ratingCount: number;
  user: { avatarUrl: string | null };
}

export interface SearchItem {
  id: string;
  title: string;
  description: string;
  basePrice: number;
  priceUnit: PriceUnit;
  durationMinutes: number;
  category: { id: string; name: string; slug: string };
  provider: ProviderSummary;
  distanceKm: number | null;
}

export interface SearchResult {
  items: SearchItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PublicProvider {
  id: string;
  businessName: string;
  bio: string | null;
  experienceYears: number;
  city: string | null;
  serviceRadiusKm: number;
  portfolioImages: string[];
  ratingAvg: number;
  ratingCount: number;
  user: { avatarUrl: string | null };
  reviews: { id: string; rating: number; comment: string | null; providerReply: string | null; createdAt: string; reviewer: string }[];
  services: {
    id: string; title: string; description: string; basePrice: number; priceUnit: PriceUnit;
    durationMinutes: number; category: { name: string; slug: string };
  }[];
}

export interface MyService {
  id: string;
  title: string;
  description: string;
  basePrice: number;
  priceUnit: PriceUnit;
  durationMinutes: number;
  isActive: boolean;
  categoryId: string;
  category?: { id: string; name: string; slug: string };
}

export interface ProviderProfile {
  id: string;
  businessName: string;
  bio: string | null;
  experienceYears: number;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  serviceRadiusKm: number;
  timeZone: string;
  portfolioImages: string[];
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
}

export interface AdminCategory extends Category {
  isActive: boolean;
  _count: { services: number };
}

export interface AdminProvider {
  id: string;
  businessName: string;
  bio: string | null;
  city: string | null;
  experienceYears: number;
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
  createdAt: string;
  user: { name: string; email: string; phone: string | null; status: string };
  _count: { services: number };
}

export type BookingStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface Booking {
  id: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  notes: string | null;
  estimatedPrice: number;
  finalPrice: number | null;
  cancelReason: string | null;
  cancelledByRole: 'CUSTOMER' | 'PROVIDER' | null;
  createdAt: string;
  serviceCity: string;
  /** null for providers until the booking is accepted */
  serviceAddress: string | null;
  hasReview: boolean;
  service: { id: string; title: string; priceUnit: PriceUnit; durationMinutes: number; category: { name: string } };
  provider: { id: string; businessName: string; timeZone: string; avatarUrl?: string | null; phone?: string | null };
  customer?: { name: string; phone: string | null };
}

export interface SlotsResponse {
  date: string;
  timeZone: string;
  durationMinutes: number;
  slots: string[];
}

export interface AvailabilityWindow {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  data: { bookingId?: string } | null;
  isRead: boolean;
  createdAt: string;
}

export interface CustomerSummary { total: number; upcoming: number; completed: number; pending: number }
export interface ProviderSummary2 extends CustomerSummary { earnings: number; ratingAvg: number; ratingCount: number }


export interface MyReview {
  id: string; rating: number; comment: string | null; providerReply: string | null; createdAt: string; isHidden: boolean;
  provider: { id: string; businessName: string }; booking: { id: string; service: { title: string } };
}
export interface ProviderReview {
  id: string; rating: number; comment: string | null; providerReply: string | null; repliedAt: string | null; createdAt: string;
  customer: { name: string }; booking: { service: { title: string } };
}
export interface FavoriteProvider {
  id: string; businessName: string; city: string | null; ratingAvg: number; ratingCount: number;
  user: { avatarUrl: string | null }; _count: { services: number };
}
export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }
export interface AdminUser {
  id: string; name: string; email: string; phone: string | null; role: Role; status: 'ACTIVE' | 'SUSPENDED'; createdAt: string;
  providerProfile: { businessName: string; verificationStatus: VerificationStatus } | null;
}
export interface AdminService { id: string; title: string; basePrice: number; priceUnit: PriceUnit; isActive: boolean; category: { name: string }; provider: { businessName: string } }
export interface AdminBooking {
  id: string; status: BookingStatus; startsAt: string; createdAt: string; estimatedPrice: number; finalPrice: number | null; serviceCity: string;
  service: { title: string }; customer: { name: string }; provider: { businessName: string; timeZone: string };
}
export interface AdminReview { id: string; rating: number; comment: string | null; providerReply: string | null; isHidden: boolean; createdAt: string; customer: { name: string }; provider: { businessName: string } }
export type ComplaintStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';
export interface AdminComplaint {
  id: string; subject: string; description: string; status: ComplaintStatus; adminResponse: string | null; createdAt: string;
  author: { name: string; email: string; role: Role }; against: { name: string; role: Role } | null; booking: { id: string; service: { title: string } } | null;
}
export interface ProviderAnalytics {
  months: { month: string; bookings: number; completed: number; earnings: number }[];
  distribution: { status: string; count: number }[];
  thisMonthEarnings: number; last12Earnings: number; averageJobValue: number;
}
export interface AdminAnalytics {
  registrations: { month: string; customers: number; providers: number }[];
  bookingsByMonth: { month: string; bookings: number; completed: number }[];
  statusDistribution: { status: string; count: number }[];
  activity: { at: string; type: 'booking' | 'signup'; text: string }[];
}
export interface PlatformSettings {
  bookingMinNoticeHours: number; bookingMaxAdvanceDays: number; cancelCutoffHours: number; slotStepMinutes: number; uploadsEnabled: boolean;
}

/** One page of a list, as returned by the API's paginated endpoints. */
export interface PageOf<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}
