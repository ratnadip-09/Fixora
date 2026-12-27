# Architecture decisions

Short records of the decisions that shape Fixora, with the trade-off behind each.

## 1. Layered backend (routes → validators → controllers → services → repositories)
Controllers only translate HTTP; services hold business rules and transactions; Prisma is reached through services/repositories. **Why:** rules like "who may cancel" live in one place and are testable without HTTP. **Trade-off:** a little ceremony for small features.

## 2. Authentication: short access token in memory + rotating httpOnly refresh cookie
Access JWT (15 min) is kept in JavaScript memory, never `localStorage`, so XSS can't steal a long-lived credential. The refresh JWT (7 days) is an httpOnly, `Secure`, `SameSite=None` cookie scoped to `/api/auth`. Revocation uses `User.tokenVersion` (logout, password change, suspension bump it). **CSRF:** cookie endpoints reject foreign `Origin`s, CORS allows a single origin, and tokens in bodies are unreadable cross-origin. **Trade-off:** a reload needs one silent refresh call.

## 3. Every authenticated request checks account status
Suspension must apply immediately, so `authenticate` reads the account status (15 s in-process cache, invalidated on change) and the Socket.IO handshake does the same. **Trade-off:** one cached lookup per request; on a multi-instance deployment another instance can lag by up to the cache TTL (use Redis pub/sub or drop the TTL if that matters).

## 4. Booking integrity in three layers
1. One slot generator (`utils/slots.ts`) used for both listing and validating. 2. A transaction that locks the provider row (`SELECT … FOR UPDATE`) before re-checking the slot, so concurrent requests queue. 3. A PostgreSQL `EXCLUDE USING gist` constraint on `(providerId, tsrange(startsAt, endsAt))` for active statuses as the last line of defence. Status changes are compare-and-set on the previous status. **Why not only a constraint?** It gives a poor error and can't validate working hours. **Why not only code?** Another writer or a bug could bypass it.

## 5. Time handling
Instants are stored in UTC. Availability (`"09:00"`) and "which day is this slot on" are interpreted in the provider's IANA zone (`ProviderProfile.timeZone`) using Luxon, which handles DST. Slots are listed as UTC instants and formatted in the provider's zone in the UI.

## 6. Privacy by construction
Search never returns coordinates; providers see only a booking's city until they accept; public reviews show "First L."; other people's bookings return 404, not 403; password hashes and token versions are stripped in one place (`toPublicUser`).

## 7. Notifications: persist, then push
Notifications are rows created inside the same transaction as the change they describe. Socket.IO pushes only **after commit**, so a rollback never produces a phantom alert. The UI also polls as a fallback, so WebSocket-hostile networks still work.

## 8. Search and location
Text search uses case-insensitive `contains` (trigram indexes in `prisma/sql/performance_indexes.sql`). Location search narrows with a lat/lng bounding box in SQL and computes exact haversine distance in the API (cap 500 candidates). **Upgrade path:** PostGIS `geography` + GiST index when data grows.

## 9. Prisma schema plus idempotent SQL
Things Prisma can't express (exclusion constraint, CHECK constraints, trigram indexes) live in `backend/prisma/sql/*.sql`, are idempotent and run via `npm run db:setup` after migrations. The Render start command does this on every boot.

## 10. Frontend
React Query owns server state; React context owns only the session and toasts. Forms use React Hook Form + Zod that mirror (never replace) backend validation. Routes behind sign-in and rarely used pages are lazy-loaded; vendor code is split into cacheable chunks; charts load only on chart pages.

## 11. Observability, pagination and upload trust (V2 Phase 0)
Logs are structured JSON with a request id that is also returned to the client and embedded in error bodies, so support can find an exact request. List endpoints share one pagination helper and keep their original response keys (additive metadata) so no client breaks. Image URLs are only accepted from this app's own Cloudinary account and folder, and the upload signature pins formats, because trusting any `https` URL would let users store arbitrary remote content that other users' browsers then load.

## 12. Module boundaries

**Backend** (`backend/src`): `routes → middleware/validators → controllers → services → Prisma`.

| Layer | May not import |
|---|---|
| `services`, `repositories` | controllers, routes, middleware |
| `utils` | controllers, routes, middleware, services, repositories |
| `controllers`, `routes` | Prisma client, repositories |

Routes are split by feature (`routes/<feature>.routes.ts`); shared role guards are in `routes/guards.ts`. Each router declares full paths under `/api`.

Services may use Prisma directly. Add a repository only when several services share the same queries. This supersedes the stricter wording in decision 1.

**Frontend** (`frontend/src`):

| Layer | May not import |
|---|---|
| `services`, `utils`, `types` | pages, components, contexts, layouts, hooks |
| `components` | pages, layouts |
| `components/ui` | services, contexts |

Feature components are grouped in `components/<feature>/` (`account`, `booking`, `reviews`, `services`, `support`, `uploads`), beside `layout` and the presentational `ui` kit. API calls are split by feature in `services/endpoints/`; import them from `@/services/endpoints`. React Query cache keys come from `services/queryKeys.ts`.

`npm run lint` enforces these rules in both apps and in CI. `npm run format` applies Prettier; existing files have not been reformatted yet.

## Not implemented (by design or scope)
Online payments (earnings derive from completed bookings, so there is no `Payment` table), email verification and password reset (need an email provider), map tiles, multi-instance Socket.IO adapter, PostGIS.
