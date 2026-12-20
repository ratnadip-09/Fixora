import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, refreshSession, setAccessToken } from '@/services/api';
import type { User } from '@/types';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: 'CUSTOMER' | 'PROVIDER';
  businessName?: string;
}

interface AuthContextValue {
  user: User | null;
  /** true until the first silent session restore finishes */
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  /** Re-read the signed-in user (e.g. after editing a profile). */
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((u: User, token: string) => {
    setAccessToken(token);
    setUser(u);
    return u;
  }, []);

  // Restore the session from the httpOnly refresh cookie on first load.
  useEffect(() => {
    refreshSession()
      .then((r) => apply(r.user, r.accessToken))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [apply]);

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('fixora:session-expired', onExpired);
    return () => window.removeEventListener('fixora:session-expired', onExpired);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login: async (email, password) => {
        const { data } = await api.post<{ user: User; accessToken: string }>('/auth/login', { email, password });
        return apply(data.user, data.accessToken);
      },
      register: async (payload) => {
        const { data } = await api.post<{ user: User; accessToken: string }>('/auth/register', payload);
        return apply(data.user, data.accessToken);
      },
      refreshUser: async () => {
        const { data } = await api.get<{ user: User }>('/auth/me');
        setUser(data.user);
      },
      logout: async () => {
        try {
          await api.post('/auth/logout');
        } finally {
          setAccessToken(null);
          setUser(null);
        }
      },
    }),
    [user, loading, apply],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
