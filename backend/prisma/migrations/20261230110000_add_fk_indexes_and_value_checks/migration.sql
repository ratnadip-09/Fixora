-- Foreign keys that had no index: lookups and deletes on the parent scanned the whole child table.
CREATE INDEX "Booking_serviceId_idx" ON "Booking"("serviceId");
CREATE INDEX "Booking_addressId_idx" ON "Booking"("addressId");
CREATE INDEX "Complaint_bookingId_idx" ON "Complaint"("bookingId");
CREATE INDEX "Complaint_againstUserId_idx" ON "Complaint"("againstUserId");

-- Value rules, matching what the API already validates. NOT VALID: new and updated rows are checked,
-- while old rows can't make this migration (and so a deployment) fail. See docs/DEPLOYMENT.md.
ALTER TABLE "Service" ADD CONSTRAINT "service_values_check"
  CHECK ("basePrice" > 0 AND "durationMinutes" BETWEEN 15 AND 720) NOT VALID;

ALTER TABLE "Booking" ADD CONSTRAINT "booking_prices_check"
  CHECK ("estimatedPrice" >= 0 AND ("finalPrice" IS NULL OR "finalPrice" >= 0)) NOT VALID;

ALTER TABLE "ProviderProfile" ADD CONSTRAINT "provider_values_check"
  CHECK (
    "experienceYears" BETWEEN 0 AND 70
    AND "serviceRadiusKm" BETWEEN 1 AND 200
    AND "ratingAvg" BETWEEN 0 AND 5
    AND "ratingCount" >= 0
  ) NOT VALID;

ALTER TABLE "ProviderProfile" ADD CONSTRAINT "provider_location_check"
  CHECK (
    ("latitude" IS NULL) = ("longitude" IS NULL)
    AND "latitude" BETWEEN -90 AND 90
    AND "longitude" BETWEEN -180 AND 180
  ) NOT VALID;
