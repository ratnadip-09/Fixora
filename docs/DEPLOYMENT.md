# Deployment guide

Frontend → **Vercel**, API + PostgreSQL → **Render**, images → **Cloudinary**.

## 0. Before you start
- Push the repo to GitHub. **Commit `backend/prisma/migrations/`** (generate it locally with `npx prisma migrate dev --name init`).
- Never commit `.env` files. Only `.env.example` is tracked.

## 1. Database + API on Render
1. *New → Blueprint*, select the repo. `render.yaml` creates the PostgreSQL database and the `fixora-api` web service.
2. Set the `sync: false` variables:
   - `CLIENT_URL` – the exact Vercel origin, e.g. `https://fixora.vercel.app` (no trailing slash). It controls CORS, the CSRF origin check and Socket.IO.
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (optional; uploads are disabled without them).
   - `RESEND_API_KEY`, `EMAIL_FROM` (needed for password reset). Create a key at resend.com and verify your own domain there; without a verified domain Resend only delivers to your own address.
   - Optional rule overrides: `BOOKING_MIN_NOTICE_HOURS`, `BOOKING_MAX_ADVANCE_DAYS`, `CANCEL_CUTOFF_HOURS`, `SLOT_STEP_MINUTES`.
3. JWT secrets are generated for you. To rotate them, set new values (everyone must sign in again).
4. On every deploy the start command runs `prisma migrate deploy`, then `npm run db:setup` (idempotent exclusion/CHECK constraints and trigram indexes), then starts the API. Health check: `/api/health/ready`.
5. Create the first admin: open a Render shell on the service and run
   `ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-password' npm run prisma:seed`
   (this also seeds the 10 categories). Do **not** set `SEED_DEMO` in production.

## 2. Frontend on Vercel
1. *Add New → Project*, import the repo, set **Root Directory** to `frontend`.
2. Environment variables: `VITE_API_URL=https://<your-render-service>.onrender.com/api`, optionally `VITE_CURRENCY` (default `INR`) and `VITE_SUPPORT_EMAIL`.
3. Deploy. `vercel.json` handles SPA routing, immutable asset caching and security headers. The Content-Security-Policy ships as **Report-Only**: open the site, check the browser console for violations (custom API domain? add it to `connect-src`), then rename the header to `Content-Security-Policy` to enforce it.

## 3. Cloudinary
Create a free account and copy the cloud name, API key and secret into the Render variables. Uploads are signed by the API and sent directly from the browser; the secret never reaches the frontend.

## 4. Smoke test checklist
1. `GET https://<api>/api/health/ready` → `{ "status": "ready" }`.
2. Register a customer and a provider; sign in as admin and verify the provider.
3. As the provider: set availability and add a service. As the customer: find it, book a slot, then book it again from a second browser → `409`.
4. Accept → start → complete the job; leave a review; confirm the bell updates live.
5. Suspend the customer as admin → their next request is refused immediately.

## 5. Operations notes
- **Free-tier caveats:** Render free web services sleep when idle (first request is slow) and free databases expire; use paid plans for a real launch.
- **Backups:** enable Render's database backups before storing real data.
- **Scaling out:** with more than one API instance, add the Socket.IO Redis adapter and move the account-status cache to Redis (see ARCHITECTURE.md §3).
- **Migrations:** always generate with `prisma migrate dev` locally, commit, and let deploys run `migrate deploy`. Never edit an applied migration.
- **CI:** `.github/workflows/ci.yml` runs typecheck + tests for both apps, and the real-PostgreSQL concurrency/relational tests against a service container.

## Check the rate limits after deploying
Request `/api/categories` from two different networks (for example home Wi-Fi and mobile data) and compare the
`RateLimit-Remaining` response header. Each network should have its own count. If they share one count, raise
`TRUST_PROXY_HOPS` by one and check again. Never set it higher than needed: visitors could then fake their address.

The website's full Content-Security-Policy is still "report only". Before enforcing it, open the live site with the
browser console and confirm there are no violations. A custom API domain must be added to `connect-src` first.

## Find inconsistent rows from before the relationship checks
All three queries should return nothing. The checks only apply to new writes, so fix any row listed here by hand.
```sql
SELECT b.id FROM "Booking" b JOIN "Service" s ON s.id = b."serviceId" WHERE s."providerId" <> b."providerId";
SELECT b.id FROM "Booking" b JOIN "Address" a ON a.id = b."addressId" WHERE a."userId" <> b."customerId";
SELECT r.id FROM "Review" r JOIN "Booking" b ON b.id = r."bookingId"
  WHERE r."customerId" <> b."customerId" OR r."providerId" <> b."providerId";
```

## Check old rows against the value rules
The value checks skip rows that existed before them (though such a row is checked when next updated).
Run these once. An error names a rule that some old row breaks; fix the row and run it again.
```sql
ALTER TABLE "Service" VALIDATE CONSTRAINT "service_values_check";
ALTER TABLE "Booking" VALIDATE CONSTRAINT "booking_prices_check";
ALTER TABLE "ProviderProfile" VALIDATE CONSTRAINT "provider_values_check";
ALTER TABLE "ProviderProfile" VALIDATE CONSTRAINT "provider_location_check";
```
