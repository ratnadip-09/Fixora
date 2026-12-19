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
