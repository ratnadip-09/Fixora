-- Foreign keys prove that linked rows exist, not that they agree with each other. These triggers do.
-- Triggers rather than composite foreign keys: Prisma ignores them, so they cause no schema drift.
-- Existing rows are not re-checked (see docs/DEPLOYMENT.md for a query that finds bad ones).

-- A booking's provider must own the service, and a saved address must be the customer's own.
CREATE FUNCTION booking_relations_check() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Service" WHERE "id" = NEW."serviceId" AND "providerId" = NEW."providerId") THEN
    RAISE EXCEPTION 'booking_service_provider_mismatch' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW."addressId" IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM "Address" WHERE "id" = NEW."addressId" AND "userId" = NEW."customerId") THEN
    RAISE EXCEPTION 'booking_address_owner_mismatch' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER booking_relations
  BEFORE INSERT OR UPDATE OF "serviceId", "providerId", "customerId", "addressId" ON "Booking"
  FOR EACH ROW EXECUTE FUNCTION booking_relations_check();

-- A review names the same customer and provider as its booking.
CREATE FUNCTION review_relations_check() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "Booking"
    WHERE "id" = NEW."bookingId" AND "customerId" = NEW."customerId" AND "providerId" = NEW."providerId"
  ) THEN
    RAISE EXCEPTION 'review_booking_mismatch' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER review_relations
  BEFORE INSERT OR UPDATE OF "bookingId", "customerId", "providerId" ON "Review"
  FOR EACH ROW EXECUTE FUNCTION review_relations_check();

-- A service that has bookings cannot be moved to another provider.
CREATE FUNCTION service_owner_check() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."providerId" <> OLD."providerId" AND EXISTS (SELECT 1 FROM "Booking" WHERE "serviceId" = OLD."id") THEN
    RAISE EXCEPTION 'service_with_bookings_cannot_change_provider' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER service_owner
  BEFORE UPDATE OF "providerId" ON "Service"
  FOR EACH ROW EXECUTE FUNCTION service_owner_check();
