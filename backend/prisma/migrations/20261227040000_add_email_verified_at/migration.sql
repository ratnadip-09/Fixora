-- Additive and nullable: existing accounts are kept and start as "not verified".
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);
