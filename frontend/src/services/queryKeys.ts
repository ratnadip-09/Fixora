/**
 * Every React Query cache key in one place.
 * Invalidating a key also invalidates every key that starts with it, so `bookings.all`
 * covers all booking queries and `myServices.all` covers the list and each service.
 */
type Id = string | undefined;
type Params = Record<string, unknown>;

export const queryKeys = {
  // public
  categories: ['categories'],
  search: (params: string) => ['search', params],
  service: (id: Id) => ['service', id],
  provider: (id: Id) => ['provider', id],
  slots: (serviceId: Id, date: string) => ['slots', serviceId, date],

  // signed-in users
  bookings: {
    all: ['bookings'],
    one: (id: Id) => ['bookings', 'one', id],
    list: (scope: string) => ['bookings', 'list', scope],
    recent: ['bookings', 'recent'],
    summary: ['bookings', 'summary'],
    provider: (params: Params | undefined) => ['bookings', 'provider', params],
    providerSummary: ['bookings', 'provider-summary'],
  },
  notifications: ['notifications'],
  favorites: ['favorites'],
  myReviews: ['my-reviews'],

  // provider workspace
  myProfile: ['my-profile'],
  myServices: {
    all: ['my-services'],
    one: (id: Id) => ['my-services', 'one', id],
  },
  availability: ['availability'],
  providerReviews: ['provider-reviews'],
  providerAnalytics: ['provider-analytics'],

  // administration
  admin: {
    stats: ['admin-stats'],
    analytics: ['admin-analytics'],
    settings: ['admin-settings'],
    categories: ['admin-categories'],
    users: { all: ['admin-users'], list: (params: Params) => ['admin-users', params] },
    services: { all: ['admin-services'], list: (params: Params) => ['admin-services', params] },
    reviews: { all: ['admin-reviews'], list: (params: Params) => ['admin-reviews', params] },
    complaints: { all: ['admin-complaints'], list: (params: Params) => ['admin-complaints', params] },
    bookings: (params: Params) => ['admin-bookings', params],
    providers: { all: ['admin-providers'], list: (status: string | undefined) => ['admin-providers', status] },
  },
} as const;
