// Reviews, favorites and complaints.
import type { FavoriteProvider, MyReview, ProviderReview } from '@/types';
import { api } from '../api';
import { fetchPage } from './paging';
import { data } from './unwrap';

export const createReview = (body: { bookingId: string; rating: number; comment?: string }) => data(api.post('/reviews', body));
export const fetchMyReviews = () => data(api.get<{ reviews: MyReview[] }>('/reviews/mine')).then((d) => d.reviews);
export const fetchProviderReviews = () => data(api.get<{ reviews: ProviderReview[] }>('/provider/reviews')).then((d) => d.reviews);
export const replyToReview = (id: string, reply: string) => api.post(`/provider/reviews/${id}/reply`, { reply });
export const fetchFavorites = () => data(api.get<{ providers: FavoriteProvider[] }>('/favorites')).then((d) => d.providers);
export const addFavorite = (providerId: string) => api.put(`/favorites/${providerId}`);
export const removeFavorite = (providerId: string) => api.delete(`/favorites/${providerId}`);
export const createComplaint = (body: { bookingId?: string; subject: string; description: string }) => data(api.post('/complaints', body));
export const fetchMyReviewsPage = (page: number) => fetchPage<MyReview>('/reviews/mine', 'reviews', page);
export const fetchProviderReviewsPage = (page: number) => fetchPage<ProviderReview>('/provider/reviews', 'reviews', page);
export const fetchFavoritesPage = (page: number) => fetchPage<FavoriteProvider>('/favorites', 'providers', page);
