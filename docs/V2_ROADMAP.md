# Fixora V2 roadmap

V2 extends the existing platform; nothing is rebuilt. Every database change is **additive** (new tables/columns, backfilled in SQL, applied with `prisma migrate deploy`, never `migrate reset`). Each phase ends with passing unit tests, real-PostgreSQL integration tests, and a commit.

## Gap analysis (baseline = end of V1)

| Area | Already working | Partial | Missing |
|---|---|---|---|
| A. Customer dashboard | booking counts, favorites, profile, notifications | history has upcoming/past only | spending analytics, recently viewed, reminders, address book UI |
| B. Provider dashboard | earnings, accept/reject, services, reviews + replies, 12-month revenue | weekly-hours editor, no calendar | time off, performance stats |
| C. Booking | 6 statuses, live updates, 3-layer overlap protection, history | one fixed cancellation cut-off | reference ID, rescheduling, tiered policy, request expiry |
| D. Discovery | name/category/price/rating/city filters, sorting, geolocation radius | no availability filter | suggestions, recent searches |
| E. Payments | none | | Razorpay, cash flow, transactions, refunds, invoices |
| F. Reviews | complete (one per completed booking, aggregate, moderation, replies) | | report-a-review |
| G. Admin | users, verification, categories, bookings (view), complaints, analytics | | revenue analytics, payment monitoring, refunds, CSV reports |
| H. Notifications | bell, list, read/all, live push | list not paginated in UI | payment/reschedule/reminder types, scheduler |
| I. AI | none | | search, recommendations, support assistant, description suggestions |
| J. Security/performance | RBAC, validation, rate limits, CSRF guard, immediate suspension, audit gate | pagination, logging | (see Phase 0) |
| UI/UX | responsive, skeletons, empty/error states, toasts, charts | | dark theme, motion, real featured providers |

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | **Baseline**: real-PostgreSQL verification, structured logging, uniform pagination, upload hardening, address de-duplication | **done** |
| 1 | Theme foundation: semantic tokens, light/dark/system | next |
| 2 | Booking v2: reference IDs, rescheduling, tiered cancellation policy, request expiry, provider time-off, reminder scheduler | |
| 3 | Payments: Razorpay (test mode), cash flow, transactions, refunds, PDF invoices | |
| 4 | Dashboards v2: spending analytics, history filters, recently viewed, provider performance, availability calendar | |
| 5 | Discovery v2: suggestions, recent searches, trigram ranking, availability filter, real featured providers | |
| 6 | Admin v2: revenue analytics, payment monitoring, refund handling, CSV reports, booking actions | |
| 7 | AI: smart search, recommendations, support assistant, description suggestions (deterministic first, LLM optional) | |
| 8 | Finish: UI polish, end-to-end smoke test, README rewrite, screenshots script | |

## Defaults in force (change by asking)

1. **Payments:** customer chooses online or cash when booking. Online payment opens after the provider accepts. Cash is marked collected by the provider at completion.
2. **Cancellation policy** (admin-editable): >24 h → 100 % refund, 2–24 h → 50 %, <2 h → 0 %. Provider-initiated cancellations always refund in full.
3. **Commission:** configurable platform percentage, default 0 %.
4. **Invoices:** INR, optional configurable tax rate (default 0 %).
5. **Reminders:** in-app only (no email provider configured).
6. **AI:** Anthropic Claude behind a small interface; every feature works without a key.
7. **Recently viewed/searched:** server-side for signed-in users, local storage for guests.

---

## Phase 0 – what changed

**Verified on a real PostgreSQL 16** (see "How it was verified" below): the schema, the exclusion/CHECK constraints, the trigram indexes (SQL is idempotent: applied twice), 10 simultaneous bookings for one slot (exactly one wins), a raw overlapping insert (rejected by the database), cascade/restrict rules, and a full HTTP journey across ~50 routes. No defects were found in existing queries.

| Change | Detail |
|---|---|
| Structured logging | `pino` JSON logs, `X-Request-Id` on every response (a caller-supplied id is honoured only if it is a harmless token), credentials redacted, slow queries (`SLOW_QUERY_MS`, default 500) logged without bound parameters. Replaces `morgan`. |
| Error format | `{ error: { code, message, details?, requestId } }`: the id matches the response header and the log line. Oversized bodies now return `413 PAYLOAD_TOO_LARGE`. |
| Pagination | `utils/pagination.ts`. Added to bookings (customer + provider), notifications, favorites, my reviews, provider reviews, provider services, my complaints. **Backward compatible:** original keys unchanged, `total/page/pageSize/pages` added; bookings still accept `limit`; defaults keep old behaviour (100 for lists that used to return everything). Stable ordering (`createdAt, id`) so pages never overlap or skip. |
| Upload hardening | Avatar, portfolio and category image URLs must come from **this app's Cloudinary account and `fixora/` folder** (previously any https URL). The upload signature pins `allowed_formats` (`jpg,jpeg,png,webp`) and an optional signed `upload_preset` (use it to cap file size/moderate in the Cloudinary console). The browser uploader rejects other types up front. |
| Address de-duplication | A booking reuses an identical saved address instead of inserting a duplicate row each time. |

### New environment variables
`LOG_LEVEL`, `SLOW_QUERY_MS`, `CLOUDINARY_UPLOAD_PRESET` (all optional; see `backend/.env.example`).

### How it was verified
- Unit/API tests (mocked Prisma): **82 backend, 32 frontend**.
- Real-database tests (`npm run test:integration`): **19 tests** (concurrency, relational rules, API journey).
- The sandbox used for development cannot download Prisma's native engines, so the integration run used Prisma's bundled WASM engine with the `pg` adapter and DDL generated from the schema. That exercises all of the application's queries and SQL on a real server, but it is **not** a substitute for your own run through the normal `prisma migrate deploy` → `npm run db:setup` → `npm run test:integration` flow; CI does exactly that.
