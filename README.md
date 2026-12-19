# Fixora – Reliable Local Services, Just a Click Away.

Full-stack local service-booking marketplace: React + Vite + TypeScript + Tailwind (frontend), Node + Express + TypeScript (backend), PostgreSQL + Prisma (database).

**Status: Levels 1–2 complete (Foundation, Core marketplace).** See the roadmap at the bottom.

## Architecture

```
Browser (React SPA, Vercel)
   │  Authorization: Bearer <access JWT, 15 min, memory only>
   │  httpOnly cookie <refresh JWT, 7 days, path=/api/auth>
   ▼
Express API (Render)  routes → validators (Zod) → controllers → services → repositories → Prisma
   ▼
PostgreSQL
```

- **Layering:** controllers handle HTTP only; services hold business rules; repositories are the only place that talks to Prisma for a given aggregate.
- **Auth:** short-lived access token kept in JS memory (never `localStorage`), long-lived refresh token in an httpOnly cookie. Refresh tokens are rotated on use and revoked server-side through `User.tokenVersion` (logout bumps it).
- **RBAC:** `authenticate` + `authorize('ADMIN')` middleware; frontend `ProtectedRoute roles=[…]` is UX only, the backend is authoritative.
- **Errors:** one `errorHandler` converts Zod, `ApiError` and Prisma errors to `{ error: { code, message, details? } }`.

## Database relationships

- `User 1—0..1 ProviderProfile` (cascade) · `User 1—* Address` · `User 1—* Notification`
- `ProviderProfile 1—* Service`, `1—* ProviderAvailability`, `1—* Booking`, `1—* Review`
- `ServiceCategory 1—* Service` (restrict delete; deactivate instead)
- `Booking *—1 User(customer)`, `*—1 ProviderProfile`, `*—1 Service`, `*—0..1 Address` (address text is snapshotted), `1—0..1 Review`
- `Favorite` unique on `(customerId, providerId)` · `Review.bookingId` unique (one review per booking)
- `Complaint` → author, optional target user, optional booking
- Enums: `Role`, `AccountStatus`, `VerificationStatus`, `BookingStatus`, `PriceUnit`, `NotificationType`, `ComplaintStatus`
- `Payment` is deliberately omitted (spec: only if payments are implemented); earnings derive from COMPLETED bookings.
- Level 3 adds a raw-SQL migration with a `btree_gist` EXCLUDE constraint so overlapping bookings are impossible under concurrency.

## Run it locally

Prerequisites: Node 20+, PostgreSQL 14+ (local or hosted).

```bash
# 1. Database
createdb fixora        # or create one on Neon/Supabase/Render and use its URL

# 2. Backend
cd backend
cp .env.example .env   # set DATABASE_URL and two long random JWT secrets
npm install
npx prisma migrate dev --name init   # creates prisma/migrations and applies them
npm run prisma:seed                  # 10 categories + first admin (ADMIN_EMAIL / ADMIN_PASSWORD)
npm run dev                          # http://localhost:5000/api/health

# 3. Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                          # http://localhost:5173
```

Commit the generated `backend/prisma/migrations/` folder.

## Level 2 notes

- **Discovery visibility:** public search, service and provider pages only return *active* services of providers whose status is `VERIFIED` and whose account is `ACTIVE`. Sign up as a provider, then sign in as admin → *Provider verification* → Verify.
- **Local demo data (optional):** `SEED_DEMO=true npm run prisma:seed` adds a verified provider in Imphal (`demo.provider@fixora.local` / `DemoPass123`) with two services. Ignored in production.
- **Location search:** the DB narrows by a lat/lng bounding box, exact haversine distance is computed in the API (candidate cap 500). Exact provider coordinates are never returned publicly. For large datasets move this to PostGIS.
- **Uploads:** set `CLOUDINARY_*` in `backend/.env`. The API signs the request; the browser uploads directly. Without credentials the API returns `503 UPLOADS_DISABLED` and the uploader shows that error.
- **Map display:** no map tiles are rendered yet; discovery uses browser geolocation + coordinates. A Leaflet/OpenStreetMap map is a good Level 5 polish item.
- **Availability filter:** needs provider schedules, so it ships in Level 3 with availability management.

## Tests

```bash
cd backend  && npm test    # auth, validation, RBAC, session revocation (Prisma mocked; real-DB booking tests arrive in Level 3)
cd frontend && npm test    # landing page component test
```

## Production notes

- Backend build: `npm run build` → `npm start`; run `npm run prisma:deploy` on release.
- Cross-site cookies in production require HTTPS (`SameSite=None; Secure` is set automatically when `NODE_ENV=production`) and `CLIENT_URL` must equal the exact Vercel origin.
- Never commit `.env`; only `.env.example` files are tracked.

## Roadmap

- [x] **Level 1 – Foundation** (this commit)
- [x] **Level 2 – Core marketplace**: provider profiles, service CRUD, admin categories + provider verification, search/filter/sort, location discovery, signed Cloudinary uploads
- [ ] Level 3 – Booking system · [ ] Level 4 – Advanced features · [ ] Level 5 – Production readiness
