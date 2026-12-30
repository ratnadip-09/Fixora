-- The API already lowercases emails. This stops anything else (scripts, manual edits) from adding a
-- second account that differs only by capitals, together with the existing unique index on "email".

-- Fix any such rows. If two accounts differ ONLY by capitals this fails on the unique index and
-- nothing is changed: merge or rename one of them first.
UPDATE "User" SET "email" = lower(btrim("email")) WHERE "email" <> lower(btrim("email"));

ALTER TABLE "User" ADD CONSTRAINT "User_email_lowercase_check" CHECK ("email" = lower(btrim("email")));
