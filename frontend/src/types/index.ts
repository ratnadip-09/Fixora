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
