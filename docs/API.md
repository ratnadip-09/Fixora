# Fixora API reference

Base URL: `http://localhost:5000/api` (production: your Render URL + `/api`). All bodies are JSON.

**Auth:** send `Authorization: Bearer <accessToken>` (15-minute token returned by login/register/refresh). The refresh token lives in an httpOnly cookie scoped to `/api/auth`.
**Roles:** `PUBLIC` · `ANY` (signed in) · `CUSTOMER` · `PROVIDER` · `ADMIN`.
**Errors** always look like `{ "error": { "code": "…", "message": "…", "details": [{ "field": "…", "message": "…" }], "requestId": "…" } }`; `requestId` equals the `X-Request-Id` response header.
**Pagination:** list endpoints accept `?page=&pageSize=` (max 100) and add `total, page, pageSize, pages` next to their original key.

| Status | Codes you may see |
|---|---|
| 400 | `VALIDATION_ERROR`, `BAD_REQUEST` |
| 401 | `UNAUTHORIZED` |
| 403 | `FORBIDDEN`, `ACCOUNT_SUSPENDED`, `BAD_ORIGIN` |
| 413 | `PAYLOAD_TOO_LARGE` |
| 404 | `NOT_FOUND` (also returned for other people's bookings, to avoid id probing) |
| 409 | `CONFLICT`, `SLOT_UNAVAILABLE` |
| 429 | `RATE_LIMITED` |
| 503 | `UPLOADS_DISABLED`, `EMAIL_DISABLED` |

## Health
| Method & path | Role | Description |
|---|---|---|
| GET `/health` | PUBLIC | Liveness. |
| GET `/health/ready` | PUBLIC | Readiness: runs `SELECT 1` against PostgreSQL (503 if unavailable). |

## Auth
| Method & path | Role | Description |
|---|---|---|
| POST `/auth/register` | PUBLIC | `{ name, email, password, phone?, role: CUSTOMER\|PROVIDER, businessName? }` → `{ user, accessToken }` + refresh cookie. Providers start `PENDING` verification. Admins cannot self-register. |
| POST `/auth/login` | PUBLIC | `{ email, password }` → `{ user, accessToken }`. Identical 401 for wrong password / unknown email. |
| POST `/auth/refresh` | cookie | Rotates the refresh cookie, returns a new `accessToken`. Replaying a replaced token ends that device's session (10-second allowance for parallel tabs, which get an `accessToken` and no new cookie). Foreign `Origin` → 403 `BAD_ORIGIN`. |
| POST `/auth/logout` | cookie | Signs out this device only. 204. Password change, password reset and suspension sign out all devices. |
| POST `/auth/change-password` | ANY | `{ currentPassword, newPassword }`. Signs out all other devices, keeps this one. |
| POST `/auth/forgot-password` | PUBLIC | `{ email }`. Always the same 200 message, whether or not the account exists. Emails a link valid for 30 minutes. 503 `EMAIL_DISABLED` if email is not configured in production. 5 requests per 15 minutes per IP. |
| POST `/auth/reset-password` | PUBLIC | `{ token, newPassword }` → 204. The link works once. Signs out all devices. 400 for an invalid or expired link. |
| POST `/auth/verify-email` | PUBLIC | `{ token }` → 204. Link from the sign-up email, valid 24 hours. |
| POST `/auth/resend-verification` | ANY | Sends a new link if the email is unverified. 503 `EMAIL_DISABLED` if email is not configured in production. 5 requests per 15 minutes per IP. |
| GET `/auth/me` | ANY | Current user (never includes the password hash). |

## Account & uploads
| Method & path | Role | Description |
|---|---|---|
| PATCH `/users/me` | ANY | `{ name?, phone?, avatarUrl? }` (empty string clears phone/avatar). |
| POST `/uploads/signature` | ANY | `{ folder: avatars\|portfolio\|categories }` → signed Cloudinary upload params (`allowedFormats`, optional `uploadPreset` must be sent exactly as returned). `avatars`: any role; `portfolio`: PROVIDER; `categories`: ADMIN (otherwise 403). 503 `UPLOADS_DISABLED` until configured. |

## Public discovery
| Method & path | Role | Description |
|---|---|---|
| GET `/categories` | PUBLIC | Active categories. |
| GET `/search` | PUBLIC | Query: `q, category (slug), city, minPrice, maxPrice, minRating, lat+lng, radiusKm, sort=relevance\|rating\|price_asc\|price_desc\|distance, page, pageSize`. Only active services of verified, active providers. Exact provider coordinates are never returned. |
| GET `/services/:id` | PUBLIC | One service with provider summary. |
| GET `/services/:id/slots?date=YYYY-MM-DD` | PUBLIC | Bookable start times (UTC ISO) in the provider's time zone, after existing bookings, notice and horizon rules. |
| GET `/providers/:id` | PUBLIC | Verified provider profile, services and visible reviews (reviewer shown as "First L."). |

## Customer
| Method & path | Role | Description |
|---|---|---|
| POST `/bookings` | CUSTOMER | `{ serviceId, startsAt, address{line1,line2?,city,state?,postalCode?}, notes? }`. Transactional; re-validates the slot; 409 `SLOT_UNAVAILABLE` if taken. Rate-limited. |
| GET `/bookings` | CUSTOMER | `?scope=upcoming\|scheduled\|past\|all&status=&page=&pageSize=&limit=`. `scheduled` = accepted or in progress, not yet ended. |
| GET `/bookings/summary` | CUSTOMER | `{ total, upcoming, completed, pending }`. |
| GET `/bookings/:id` | CUSTOMER | Own booking (404 otherwise). |
| PATCH `/bookings/:id/status` | CUSTOMER, PROVIDER | `{ action: accept\|reject\|start\|complete\|cancel, reason?, finalPrice? }`. Customers may only `cancel`. See status machine below. |
| POST `/reviews` | CUSTOMER | `{ bookingId, rating 1–5, comment? }`. Completed bookings only, once per booking. |
| GET `/reviews/mine` | CUSTOMER | Reviews the customer wrote. |
| GET `/favorites` | CUSTOMER | Saved providers. |
| PUT `/favorites/:providerId` | CUSTOMER | Save (idempotent). 204. |
| DELETE `/favorites/:providerId` | CUSTOMER | Remove. 204. |

## Customer or provider
| Method & path | Role | Description |
|---|---|---|
| POST `/complaints` | CUSTOMER, PROVIDER | `{ bookingId?, subject, description }`. With a booking, the other party is recorded; admins are notified. |
| GET `/complaints/mine` | CUSTOMER, PROVIDER | Own complaints and admin responses. |

## Notifications
| Method & path | Role | Description |
|---|---|---|
| GET `/notifications` | ANY | `{ items, unread }` (latest 30). |
| PATCH `/notifications/:id/read` | ANY | Mark one as read. 204. |
| POST `/notifications/read-all` | ANY | Mark all as read. 204. |

Real-time: connect Socket.IO to the API origin with `auth: { token: <accessToken> }`; listen for `notification` events (same shape as list items).

## Provider workspace
| Method & path | Role | Description |
|---|---|---|
| GET / PATCH `/provider/profile` | PROVIDER | Business profile (`businessName, bio, experienceYears, city, latitude+longitude, serviceRadiusKm, timeZone, portfolioImages`). |
| GET / POST `/provider/services` | PROVIDER | List / create (`categoryId, title, description, basePrice, priceUnit FIXED\|HOURLY, durationMinutes`). |
| GET / PATCH / DELETE `/provider/services/:id` | PROVIDER | Own services only. Delete is refused (409) once bookings exist. |
| GET / PUT `/provider/availability` | PROVIDER | Weekly windows `{ dayOfWeek 0–6, startTime, endTime }`; PUT replaces the whole schedule atomically. |
| GET `/provider/bookings` | PROVIDER | Same filters as customer list. Street address and phone hidden until accepted. |
| GET `/provider/bookings/summary` | PROVIDER | `{ total, pending, upcoming, completed, earnings, ratingAvg, ratingCount }`. |
| GET `/provider/bookings/:id` | PROVIDER | One booking. |
| GET `/provider/analytics` | PROVIDER | 12 months of bookings/earnings, status distribution, averages. |
| GET `/provider/reviews` | PROVIDER | Visible reviews on this provider. |
| POST `/provider/reviews/:id/reply` | PROVIDER | `{ reply }`. 204. |

## Admin
| Method & path | Description |
|---|---|
| GET `/admin/stats` | Counts of customers, providers, verification states and bookings. |
| GET `/admin/analytics` | Registrations and bookings per month, status distribution, recent activity. |
| GET `/admin/settings` | Read-only booking rules currently enforced. |
| GET `/admin/users` · PATCH `/admin/users/:id/status` | `?q&role&status&page&pageSize`; `{ status: ACTIVE\|SUSPENDED }` (suspending revokes sessions and sockets; admins are protected). |
| GET `/admin/categories` · POST `/admin/categories` · PATCH `/admin/categories/:id` | Manage categories (`isActive` to deactivate). |
| PATCH `/admin/providers/:id/verification` | `{ status: VERIFIED\|REJECTED\|PENDING, note? }`; notifies the provider. |
| GET `/admin/services` · PATCH `/admin/services/:id` | `?q&active`; `{ isActive }`. |
| GET `/admin/bookings` | `?status&page`. |
| GET `/admin/reviews` · PATCH `/admin/reviews/:id` | `?hidden`; `{ isHidden }` (recalculates provider rating). |
| GET `/admin/complaints` · PATCH `/admin/complaints/:id` | `?status`; `{ status, adminResponse? }`; notifies the reporter. |

## Booking status machine
```
PENDING ──accept──▶ ACCEPTED ──start──▶ IN_PROGRESS ──complete──▶ COMPLETED
   │ │                 │
   │ └─reject─▶ REJECTED   └─cancel (customer ≥ cutoff before start, or provider with reason)─▶ CANCELLED
   └─cancel (customer, any time while pending)─▶ CANCELLED
```
PENDING, ACCEPTED and IN_PROGRESS bookings hold their time slot.
