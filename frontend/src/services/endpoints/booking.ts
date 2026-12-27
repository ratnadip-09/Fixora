// Slots, bookings and availability.
import type { AvailabilityWindow, Booking, CustomerSummary, ProviderSummary2, SlotsResponse } from '@/types';
import { api } from '../api';
import { fetchPage } from './paging';
import { data } from './unwrap';

export const fetchSlots = (serviceId: string, date: string) => data(api.get<SlotsResponse>(`/services/${serviceId}/slots`, { params: { date } }));
export interface CreateBookingPayload {
  serviceId: string;
  startsAt: string;
  address: { line1: string; line2?: string; city: string; state?: string; postalCode?: string };
  notes?: string;
}
export const createBooking = (body: CreateBookingPayload) => data(api.post<{ booking: Booking }>('/bookings', body)).then((d) => d.booking);
export type Viewer = 'customer' | 'provider';
const base = (v: Viewer) => (v === 'customer' ? '/bookings' : '/provider/bookings');
export const fetchBookings = (v: Viewer, params: { scope?: 'upcoming' | 'past' | 'all'; status?: string; limit?: number } = {}) =>
  data(api.get<{ bookings: Booking[] }>(base(v), { params })).then((d) => d.bookings);
export const fetchBooking = (id: string) => data(api.get<{ booking: Booking }>(`/bookings/${id}`)).then((d) => d.booking);
export const bookingAction = (id: string, body: { action: 'accept' | 'reject' | 'start' | 'complete' | 'cancel'; reason?: string; finalPrice?: number }) =>
  data(api.patch<{ booking: Booking }>(`/bookings/${id}/status`, body)).then((d) => d.booking);
export const fetchCustomerSummary = () => data(api.get<CustomerSummary>('/bookings/summary'));
export const fetchProviderSummary = () => data(api.get<ProviderSummary2>('/provider/bookings/summary'));
export const fetchAvailability = () => data(api.get<{ timeZone: string; windows: AvailabilityWindow[] }>('/provider/availability'));
export const saveAvailability = (windows: AvailabilityWindow[]) => data(api.put<{ timeZone: string; windows: AvailabilityWindow[] }>('/provider/availability', { windows }));
export const fetchBookingsPage = (v: Viewer, page: number, params: { scope?: 'upcoming' | 'scheduled' | 'past' | 'all'; status?: string } = {}) =>
  fetchPage<Booking>(base(v), 'bookings', page, params);
