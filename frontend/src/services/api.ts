import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorBody, User } from '@/types';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api',
  withCredentials: true, // sends the httpOnly refresh cookie
});

// Access token lives in memory only – never localStorage – so XSS can't read it.
let accessToken: string | null = null;
export const getAccessToken = () => accessToken;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

interface AuthResponse {
  user: User | null;
  accessToken: string | null;
}

// Who this tab is showing. Tabs share one refresh cookie, so another tab can change whose it is.
let sessionUserId: string | null = null;
export const setSessionUser = (id: string | null) => {
  sessionUserId = id;
};

let refreshing: Promise<AuthResponse> | null = null;
export const refreshSession = () => {
  refreshing ??= api
    .post<AuthResponse>('/auth/refresh')
    .then((r) => r.data)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

// On 401, try one silent refresh, then replay the original request.
api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const body = (error.response?.data as ApiErrorBody | undefined)?.error;
    if (error.response?.status === 403 && body?.code === 'ACCOUNT_SUSPENDED') {
      setAccessToken(null);
      window.dispatchEvent(new Event('fixora:session-expired'));
    }
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const isAuthCall = original?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        const { accessToken: fresh, user } = await refreshSession();
        if (!fresh || !user) {
          setAccessToken(null);
          window.dispatchEvent(new Event('fixora:session-expired'));
          return Promise.reject(error);
        }
        setAccessToken(fresh);
        if (sessionUserId && user.id !== sessionUserId) {
          // Don't repeat one person's request as someone else: switch the screen instead.
          window.dispatchEvent(new CustomEvent('fixora:session-user', { detail: user }));
          return Promise.reject(error);
        }
        return api(original);
      } catch {
        setAccessToken(null);
        window.dispatchEvent(new Event('fixora:session-expired'));
      }
    }
    return Promise.reject(error);
  },
);

/** Turns any thrown value into a message that's safe to show to people. */
export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.') {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    if (!err.response) return 'Cannot reach Fixora right now. Check your connection and try again.';
    return err.response.data?.error?.message ?? fallback;
  }
  return fallback;
}

export function getFieldErrors(err: unknown): Record<string, string> {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    const out: Record<string, string> = {};
    err.response?.data?.error?.details?.forEach((d) => (out[d.field] ??= d.message));
    return out;
  }
  return {};
}
