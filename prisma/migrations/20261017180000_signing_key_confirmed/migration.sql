-- AlterTable
ALTER TABLE "Organization" ADD COLUMN "signingKeyConfirmedAt" TIMESTAMP(3);

-- Existing orgs were created with keys shown once (admin/demo); treat them as confirmed.
UPDATE "Organization" SET "signingKeyConfirmedAt" = "createdAt" WHERE "signingKeyConfirmedAt" IS NULL;
