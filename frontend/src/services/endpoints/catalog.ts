// Public browsing: categories, search, service and provider pages.
import type { Category, PublicProvider, SearchItem, SearchResult } from '@/types';
import { api } from '../api';
import { data } from './unwrap';

export const fetchCategories = () => data(api.get<{ categories: Category[] }>('/categories')).then((d) => d.categories);
export const searchServices = (params: Record<string, string | number | undefined>) =>
  data(api.get<SearchResult>('/search', { params }));
export const fetchService = (id: string) => data(api.get<{ service: SearchItem }>(`/services/${id}`)).then((d) => d.service);
export const fetchProvider = (id: string) => data(api.get<{ provider: PublicProvider }>(`/providers/${id}`)).then((d) => d.provider);
