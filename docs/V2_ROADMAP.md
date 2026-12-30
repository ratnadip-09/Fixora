# Fixora V2 roadmap

This replaces the earlier 0–8 roadmap. It follows the 0–18 phase numbering and is based on an audit of the actual code.
Nothing is rebuilt and the stack does not change. Database changes must preserve existing data (never `prisma migrate reset` on real data).

**Type:** Build = does not exist yet · Improve = exists, has gaps · Verify = exists, check and close small gaps · Done = complete.

## Working rules

- One task at a time. Each ends with tests, a type check and a short report.
- Commit related tasks together. Push only when the owner asks.
- A task that is too large is split before it is started.

## Do first: open fixes

| ID | Fix | Priority | Status |
|---|---|---|---|
| F0 | Service updates overwrote price unit and duration | Critical | Done |
| H1 | Cached data stays visible to the next user after sign-out | High | Done |
| H4 | A tab is not updated when another tab signs in as a different user (from code, not tested) | Medium | Done |

## Phases

| Task | Work | Type | Audit items |
|---|---|---|---|
| **0.1–0.6** | Project audit and this roadmap | Done | |
| 1.1 | Agree module boundaries and add lint/format tooling | Done | |
| 1.2 | Split `routes/index.ts` by feature; move database calls out of routes and controllers | Done | |
| 1.3 | Group frontend code by feature; split `endpoints.ts` | Done | |
| 1.4a | Shared query keys | Done | |
| 1.4b | Pagination controls on user lists | Done | |
| 1.5 | Restore `.env.example` files and check configuration | Done | M10 |
| 2.1a | Password reset: API and email sending | Done | |
| 2.1b | Password reset: web pages | Done | |
| 2.1c | Email verification | Done | |
| 2.2 | Review roles and ownership checks on every route | Done | |
| 2.3a | Session table (moved from 3.2) | Done | H2 |
| 2.3b | Per-device sessions with refresh-token reuse detection | Done | H2, H4 |
| 2.4 | Close validation gaps, including case-insensitive email protection | Done | |
| 2.5 | Review rate limits and security headers | Done | |
| 3.1 | Schema audit (completed by Task 0.4) | Done | |
| 3.2a | Booking status history | Done | |
| 3.2b | Relationship checks | Improve | |
| 3.3 | Missing foreign-key indexes and value checks, as migrations | Improve | M9 |
| 3.4 | Measure and optimise slow queries | Improve | |
| 3.5 | Move raw SQL into the migration flow safely | Improve | M9 |
| 4.1 | Search suggestions and better matching | Improve | |
| 4.2 | Availability-date filter and sorting | Improve | |
| 4.3 | Respect service radius; remove the 500-candidate limit | Improve | M5, M7 |
| 4.4 | Category recommendations; consistent deactivated categories | Improve | categories |
| 4.5 | Richer provider profiles | Improve | |
| 5.1 | Booking reference numbers and creation improvements | Improve | |
| 5.2 | Provider time off | Improve | |
| 5.3 | Verify double-booking protection on real PostgreSQL | Verify | |
| 5.4 | Rescheduling and cancellation policy | Build | |
| 5.5 | Status history and expiry notifications | Build | M4 |
| 6.1 | Decide real-time needs, including multiple server instances | Verify | |
| 6.2 | Live booking updates on every relevant screen | Improve | |
| 6.3 | Correct notification links and reminders | Improve | M1 |
| 6.4 | Booking-scoped customer/provider messages | Build | |
| 6.5 | Reconnect after token expiry | Improve | M2 |
| 7.1 | Payment design, including agreement on the final price | Build | M6 |
| 7.2 | Payment gateway in test mode | Build | |
| 7.3 | Server-side verification and signed webhooks | Build | |
| 7.4 | Transaction history | Build | |
| 7.5 | Refunds and invoices | Build | |
| 8.1 | Verify only completed bookings can be reviewed | Verify | |
| 8.2 | Rating calculation checks | Verify | |
| 8.3 | Report-a-review and moderation | Improve | |
| 8.4 | Suspicious-review detection | Improve | |
| 8.5 | Provider performance statistics | Build | |
| 9.1 | Admin dashboard structure | Improve | |
| 9.2 | User management | Verify | |
| 9.3 | Provider management with pagination | Improve | |
| 9.4 | Booking actions and transaction monitoring | Improve | |
| 9.5 | Reports and CSV export | Improve | |
| 10.1 | Define platform metrics | Improve | |
| 10.2 | Booking analytics using database aggregation | Improve | M8 |
| 10.3 | Revenue analytics | Build | |
| 10.4 | Provider performance analytics | Improve | M8 |
| 10.5 | Charts and visual reports | Improve | |
| 11.1 | Recommendation design (rules first) | Build | |
| 11.2 | Personalised recommendations | Build | |
| 11.3 | Search relevance ranking | Improve | |
| 11.4 | Provider matching | Build | |
| 11.5 | AI only where it solves a real problem | Build | |
| 12.1 | Visual UI audit in a real browser | Improve | |
| 12.2 | Dashboard design | Improve | |
| 12.3 | Responsive layouts | Verify | |
| 12.4 | Error boundary and loading/empty/error states | Improve | M3 |
| 12.5 | Accessibility and usability | Verify | |
| 13.1 | Endpoint audit (completed by Task 0.3) | Done | |
| 13.2 | Consistent responses | Verify | |
| 13.3 | Error handling gaps | Verify | |
| 13.4 | OpenAPI documentation | Improve | outdated docs |
| 13.5 | API performance | Improve | |
| 14.1 | Upgrade test tooling and clear development advisories | Improve | dev advisories |
| 14.2 | Backend service tests | Improve | |
| 14.3 | API tests | Improve | |
| 14.4 | Frontend component tests | Improve | |
| 14.5 | Browser end-to-end tests | Build | |
| 15.1 | Measure performance with realistic data | Build | |
| 15.2 | Frontend rendering | Improve | |
| 15.3 | Backend performance | Improve | |
| 15.4 | Caching only where measurements justify it | Build | |
| 15.5 | Scalability review | Build | |
| 16.1 | Application Dockerfiles | Build | |
| 16.2 | Development and production environments | Improve | |
| 16.3 | CI checks, including lint | Verify | |
| 16.4 | End-to-end tests in CI | Improve | |
| 16.5 | Deployment with same-site sign-in cookies | Improve | H3 |
| 17.1 | Structured logging | Verify | |
| 17.2 | Error monitoring | Build | |
| 17.3 | Health checks | Verify | |
| 17.4 | System metrics | Build | |
| 17.5 | Graceful shutdown, backups and recovery | Improve | |
| 18.1 | Security review | Verify | |
| 18.2 | Full functionality test | Verify | |
| 18.3 | Database integrity review | Verify | |
| 18.4 | Deployment review | Verify | |
| 18.5 | Final technical documentation | Improve | outdated docs |

## Order and dependencies

- Task 3.2 (session model) is needed by Task 2.3: do it first.
- Task 1.5 comes before Task 2.1, which adds email settings.
- Phase 7 needs Task 5.5 (status history). Revenue analytics (10.3) needs Phase 7.
- If the app is deployed for real users now, bring Task 16.5 forward.

## Proposed defaults (from the earlier roadmap; confirm before the related task)

1. **Payments:** online or cash; online payment opens after the provider accepts. Razorpay in test mode.
2. **Cancellation:** over 24 h = full refund, 2–24 h = 50%, under 2 h = none. Provider cancellations refund in full.
3. **Commission:** configurable, default 0%. **Invoices:** INR, configurable tax rate, default 0%.
4. **Reminders:** in-app only until an email provider is added.
5. **AI:** optional, behind a small interface; every feature works without a key.

## Earlier V2 baseline work (previous roadmap)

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
