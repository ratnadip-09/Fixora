# Fixora – Reliable Local Services, Just a Click Away.

Full-stack local service-booking marketplace: React + Vite + TypeScript + Tailwind (frontend), Node + Express + TypeScript (backend), PostgreSQL + Prisma (database).

**Status: V1 (five levels) complete; V2 in progress: Phase 0 done** (see [V2 roadmap](docs/V2_ROADMAP.md)). Documentation: [API reference](docs/API.md) · [Architecture decisions](docs/ARCHITECTURE.md) · [Deployment guide](docs/DEPLOYMENT.md) See the roadmap at the bottom.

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

- **Layering:** controllers handle HTTP only; services hold business rules and query Prisma; a repository is added only when queries are shared (see [module boundaries](docs/ARCHITECTURE.md)).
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

Optional local database: `docker compose up -d db` (then `DATABASE_URL=postgresql://fixora:fixora@localhost:5432/fixora?schema=public`).

Prerequisites: Node 20+, PostgreSQL 14+ (local or hosted).

```bash
# 1. Database
createdb fixora        # or create one on Neon/Supabase/Render and use its URL

# 2. Backend
cd backend
cp .env.example .env   # set DATABASE_URL and two long random JWT secrets
npm install
npx prisma migrate dev --name init   # creates prisma/migrations and applies them
npm run db:setup                     # idempotent: booking constraints + search indexes (see below)
npm run prisma:seed                  # 10 categories + first admin (ADMIN_EMAIL / ADMIN_PASSWORD)
npm run dev                          # http://localhost:5000/api/health

# 3. Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                          # http://localhost:5173
```

Commit the generated `backend/prisma/migrations/` folder.

### Booking integrity constraints and search indexes

Prisma's schema language can't express a PostgreSQL exclusion constraint or trigram indexes, so they live in `backend/prisma/sql/` as idempotent SQL. Apply them after the migrations with `npm run db:setup` (safe to run any number of times; the Render start command does it on every deploy).

## Level 2 notes

- **Discovery visibility:** public search, service and provider pages only return *active* services of providers whose status is `VERIFIED` and whose account is `ACTIVE`. Sign up as a provider, then sign in as admin → *Provider verification* → Verify.
- **Local demo data (optional):** `SEED_DEMO=true npm run prisma:seed` adds a verified provider in Imphal (`demo.provider@fixora.local` / `DemoPass123`) with two services and Mon–Sat 09:00–17:00 availability. Ignored in production.
- **Location search:** the DB narrows by a lat/lng bounding box, exact haversine distance is computed in the API (candidate cap 500). Exact provider coordinates are never returned publicly. For large datasets move this to PostGIS.
- **Uploads:** set `CLOUDINARY_*` in `backend/.env`. The API signs the request; the browser uploads directly. Without credentials the API returns `503 UPLOADS_DISABLED` and the uploader shows that error.
- **Map display:** no map tiles are rendered yet; discovery uses browser geolocation + coordinates. A Leaflet/OpenStreetMap map is a good next step.
- **Availability filter:** search doesn't yet filter by "available on date X"; slot availability is shown at booking time. Adding a date filter on top of `generateSlots` is a possible next step.

## Level 3 notes

- **How double-booking is prevented (three layers):**
  1. The slot list and the booking check use the *same* function (`utils/slots.ts`), so the server never trusts the browser's idea of availability.
  2. Creating a booking runs in one transaction that first locks the provider row (`SELECT … FOR UPDATE`). Concurrent requests for that provider queue up; the later one re-checks the slot, sees the first booking and gets `409 SLOT_UNAVAILABLE`.
  3. A PostgreSQL `EXCLUDE USING gist` constraint on `(providerId, tsrange(startsAt, endsAt))` for PENDING/ACCEPTED/IN_PROGRESS bookings rejects any overlapping row, even one written outside the API.
- **Pending requests hold the slot**; rejecting or cancelling frees it. Unanswered requests whose start time has passed are expired lazily on the next read.
- **Time zones:** availability (`"09:00"`) and slot dates are interpreted in the provider's IANA zone (`ProviderProfile.timeZone`, default `Asia/Kolkata`, editable). Slots are stored and returned as UTC instants.
- **Status machine:** PENDING→ACCEPTED/REJECTED/CANCELLED(customer) · ACCEPTED→IN_PROGRESS/CANCELLED · IN_PROGRESS→COMPLETED. Every change is a compare-and-set on the previous status, and the notification is written in the same transaction.
- **Cancellation rules (env-tunable):** customers cancel pending bookings freely and accepted ones until `CANCEL_CUTOFF_HOURS` (2) before the start; providers must give a reason; started jobs can't be cancelled.
- **Privacy:** providers see only the city until they accept; street address and phone are revealed from ACCEPTED onward. Other people's bookings return 404.
- **Notifications** are stored in PostgreSQL and the UI polls every 30 s (bell with unread count, mark read, mark all read). Socket.IO push is Level 4.
- **Integration test against a real database:** `TEST_DATABASE_URL=postgresql://… npm run test:integration` fires 10 simultaneous bookings at one slot and attempts a raw overlapping insert. It is skipped when the variable is unset.

## Level 4 notes

- **Reviews:** only the customer of a `COMPLETED` booking can review it, once (`Review.bookingId` is unique, and the API checks first). Creating a review, recalculating `ProviderProfile.ratingAvg/ratingCount` and notifying the provider happen in one transaction. Hiding a review (admin) recalculates the rating. Public pages show reviewers as "First L." only.
- **Real-time:** the API serves Socket.IO on the same port as REST. Clients authenticate the handshake with their access token and join a private `user:<id>` room. Notifications are saved in PostgreSQL first and pushed **after the transaction commits**, so a rolled-back change never sends an alert. The bell also polls every 60 s as a fallback, and a deployment that blocks WebSockets keeps working (just not instantly).
- **Admin:** users (suspend/activate: also revokes refresh tokens; admin accounts are protected), provider verification, categories, services (hide), bookings (no street addresses), reviews (hide), complaints (status + response, reporter is notified), analytics, and a read-only view of the server's booking rules.
- **Analytics:** monthly buckets are computed from real rows for the last 12 months (UTC). That's ideal at portfolio scale; at very large scale switch the admin queries to SQL `date_trunc` aggregates.
- **Complaints:** customers and providers file them from a booking ("Report a problem").
- **Suspension is immediate:** every authenticated request and socket handshake checks the account status (15 s cache, invalidated on change), and suspending a user disconnects their live sockets.

## Tests

```bash
cd backend  && npm test    # auth, RBAC, marketplace, booking workflow, reviews, favorites, complaints, analytics, Socket.IO (Prisma mocked; real sockets)
cd frontend && npm test    # components, pages, route guards and axe accessibility checks
TEST_DATABASE_URL=postgresql://… npm run test:integration   # backend, real PostgreSQL: concurrency, relational rules and a ~50-route HTTP journey (19 tests)
```

## Observability and API conventions

- **Logs:** JSON via `pino` (pretty in development). Every response has `X-Request-Id`; every error body carries the same `requestId`, so a user's screenshot leads straight to the log line. Queries slower than `SLOW_QUERY_MS` are logged (SQL text only).
- **Pagination:** list endpoints accept `?page=&pageSize=` and return their original key plus `total`, `page`, `pageSize`, `pages`.
- **Images:** only Cloudinary images from this app's account/`fixora/` folder can be saved; configure `CLOUDINARY_UPLOAD_PRESET` to enforce size limits server-side at Cloudinary.

## Security notes

- **Dependencies:** `npm audit --omit=dev` reports **0 vulnerabilities** for both apps (checked while building Level 5: Express 4.22.3, bcrypt 6, zod 4, react-router 7, axios 1.22). CI fails on any high-severity production advisory.
- **Known, dev-only advisories:** `npm audit` (including dev tools) still lists issues in `vitest`/`vite`/`esbuild` whose fixes need major upgrades (vitest 5 / vite 8, which didn't resolve cleanly with the current toolchain). They affect the local dev server and Vitest UI, not production code: don't run `vitest --ui` or the dev servers on untrusted networks, and plan that upgrade as routine maintenance.
- **Auth:** short-lived in-memory access token, rotating httpOnly refresh cookie, per-request account-status check, CSRF origin guard on cookie endpoints, rate limits on auth and booking routes, strict single-origin CORS, Helmet headers, 1 MB body limit, bcrypt (12 rounds), password hashes never serialised.
- **Not included:** email verification and password reset (need an email provider), 2FA, online payments.

## Production notes

Full walkthrough in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

- Backend build: `npm run build` → `npm start`; run `npm run prisma:deploy` then `npm run db:setup` on release.
- Cross-site cookies in production require HTTPS (`SameSite=None; Secure` is set automatically when `NODE_ENV=production`) and `CLIENT_URL` must equal the exact Vercel origin.
- Never commit `.env`; only `.env.example` files are tracked.

## Roadmap

- [x] **Level 1 – Foundation** (this commit)
- [x] **Level 2 – Core marketplace**: provider profiles, service CRUD, admin categories + provider verification, search/filter/sort, location discovery, signed Cloudinary uploads
- [x] **Level 3 – Booking system**: weekly availability, slot generation, transactional booking, accept/reject/start/complete/cancel, stored notifications
- [x] **Level 4 – Advanced features**: reviews & ratings, favorites, complaints, full admin dashboard, analytics & earnings charts, real-time Socket.IO notifications
- [x] **Level 5 – Production readiness**: immediate suspension enforcement, CSRF origin guard, change-password, readiness probe, trigram/composite indexes, lazy-loaded routes and vendor chunks, axe accessibility tests, public pages, Docker/Render/Vercel/CI configs, API + architecture + deployment docs
