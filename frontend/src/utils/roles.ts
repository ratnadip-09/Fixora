import type { Role } from '@/types';

export const homeFor = (role: Role) =>
  role === 'ADMIN' ? '/admin' : role === 'PROVIDER' ? '/provider' : '/customer';
