import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, refreshSession, setAccessToken, setSessionUser } from '@/services/api';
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

  const queryClient = useQueryClient();
  const userId = useRef<string | null>(null);

  /**
   * Every change of user goes through here. Cached API data belongs to whoever fetched it,
   * so it is dropped before anyone else (or a signed-out visitor) can see it.
   */
  const changeUser = useCallback(
    (next: User | null) => {
      if (userId.current && userId.current !== next?.id) queryClient.clear();
      userId.current = next?.id ?? null;
      setSessionUser(userId.current);
      setUser(next);
    },
    [queryClient],
  );

  const apply = useCallback(
    (u: User, token: string) => {
      setAccessToken(token);
      changeUser(u);
      return u;
    },
    [changeUser],
  );

  // Restore the session from the httpOnly refresh cookie on first load.
  useEffect(() => {
    refreshSession()
      .then((r) => {
        if (r.user && r.accessToken) apply(r.user, r.accessToken);
        else changeUser(null);
      })
      .catch(() => changeUser(null))
      .finally(() => setLoading(false));
  }, [apply, changeUser]);

  useEffect(() => {
    const onExpired = () => changeUser(null);
    const onUserChanged = (e: Event) => changeUser((e as CustomEvent<User>).detail);
    window.addEventListener('fixora:session-expired', onExpired);
    window.addEventListener('fixora:session-user', onUserChanged);
    return () => {
      window.removeEventListener('fixora:session-expired', onExpired);
      window.removeEventListener('fixora:session-user', onUserChanged);
    };
  }, [changeUser]);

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
        changeUser(data.user);
      },
      logout: async () => {
        try {
          await api.post('/auth/logout');
        } finally {
          setAccessToken(null);
          changeUser(null);
        }
      },
    }),
    [user, loading, apply, changeUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
