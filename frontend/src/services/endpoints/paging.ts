import type { PageOf } from '@/types';
import { api } from '../api';

export const PAGE_SIZE = 20;

/** Loads one page and renames the response's list (`bookings`, `reviews`, …) to `items`. */
export async function fetchPage<T>(url: string, key: string, page: number, params: object = {}): Promise<PageOf<T>> {
  const { data } = await api.get(url, { params: { ...params, page, pageSize: PAGE_SIZE } });
  const { [key]: items, ...meta } = data;
  return { ...meta, items };
}
