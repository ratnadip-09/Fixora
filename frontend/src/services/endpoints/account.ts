// The signed-in user.
import type { User } from '@/types';
import { api } from '../api';
import { data } from './unwrap';

export const fetchMe = () => data(api.get<{ user: User }>('/auth/me')).then((d) => d.user);
export const updateMe = (body: { name?: string; phone?: string; avatarUrl?: string }) =>
  data(api.patch<{ user: User }>('/users/me', body)).then((d) => d.user);
export const changePassword = (body: { currentPassword: string; newPassword: string }) =>
  data(api.post<{ user: User; accessToken: string }>('/auth/change-password', body));
export const requestPasswordReset = (email: string) =>
  data(api.post<{ message: string }>('/auth/forgot-password', { email }));
export const resetPassword = (body: { token: string; newPassword: string }) =>
  data(api.post<void>('/auth/reset-password', body)).then(() => undefined);
export const verifyEmail = (token: string) =>
  data(api.post<void>('/auth/verify-email', { token })).then(() => undefined);
export const resendVerification = () => data(api.post<{ message: string }>('/auth/resend-verification'));
