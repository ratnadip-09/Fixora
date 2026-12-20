-- Trigram indexes so case-insensitive "contains" searches (ILIKE '%tap%') don't scan whole tables.
-- Idempotent. Apply the same way as booking_constraints.sql (ideally as its own migration).

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS service_title_trgm      ON "Service"         USING gin ("title" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS service_desc_trgm       ON "Service"         USING gin ("description" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS provider_business_trgm  ON "ProviderProfile" USING gin ("businessName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS provider_city_trgm      ON "ProviderProfile" USING gin ("city" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS user_name_trgm          ON "User"            USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS user_email_trgm         ON "User"            USING gin ("email" gin_trgm_ops);
