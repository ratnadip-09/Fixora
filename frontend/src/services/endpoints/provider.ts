// Provider workspace: profile, services, analytics.
import type { ProviderAnalytics, MyService, ProviderProfile } from '@/types';
import { api } from '../api';
import { fetchPage } from './paging';
import { data } from './unwrap';

export const fetchMyProfile = () => data(api.get<{ profile: ProviderProfile }>('/provider/profile')).then((d) => d.profile);
export const updateMyProfile = (body: Partial<Omit<ProviderProfile, 'id' | 'verificationStatus' | 'verificationNote'>>) =>
  data(api.patch<{ profile: ProviderProfile }>('/provider/profile', body)).then((d) => d.profile);
export const fetchMyServices = () => data(api.get<{ services: MyService[] }>('/provider/services')).then((d) => d.services);
export const fetchMyService = (id: string) => data(api.get<{ service: MyService }>(`/provider/services/${id}`)).then((d) => d.service);
export type ServicePayload = Pick<MyService, 'categoryId' | 'title' | 'description' | 'basePrice' | 'priceUnit' | 'durationMinutes'> & { isActive?: boolean };
export const createService = (body: ServicePayload) => data(api.post<{ service: MyService }>('/provider/services', body));
export const updateService = (id: string, body: Partial<ServicePayload>) => data(api.patch<{ service: MyService }>(`/provider/services/${id}`, body));
export const deleteService = (id: string) => api.delete(`/provider/services/${id}`);
export const fetchProviderAnalytics = () => data(api.get<ProviderAnalytics>('/provider/analytics'));
export const fetchMyServicesPage = (page: number) => fetchPage<MyService>('/provider/services', 'services', page);
