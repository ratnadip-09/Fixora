-- Booking integrity constraints that Prisma's schema language cannot express.
-- Idempotent: safe to run more than once.
-- The API already serialises bookings per provider (SELECT … FOR UPDATE) and checks
-- overlaps in code; these constraints make double-booking impossible at the database
-- level even if another writer (or a bug) bypasses the API.

CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_no_overlap') THEN
    -- Prisma stores DateTime as timestamp(3) without time zone (UTC), hence tsrange.
    ALTER TABLE "Booking"
      ADD CONSTRAINT booking_no_overlap
      EXCLUDE USING gist (
        "providerId" WITH =,
        tsrange("startsAt", "endsAt", '[)') WITH &&
      )
      WHERE ("status" IN ('PENDING', 'ACCEPTED', 'IN_PROGRESS'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'booking_valid_range') THEN
    ALTER TABLE "Booking" ADD CONSTRAINT booking_valid_range CHECK ("endsAt" > "startsAt");
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'review_rating_range') THEN
    ALTER TABLE "Review" ADD CONSTRAINT review_rating_range CHECK ("rating" BETWEEN 1 AND 5);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'availability_valid_range') THEN
    ALTER TABLE "ProviderAvailability"
      ADD CONSTRAINT availability_valid_range CHECK ("dayOfWeek" BETWEEN 0 AND 6 AND "endTime" > "startTime");
  END IF;
END $$;
