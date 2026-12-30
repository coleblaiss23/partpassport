-- Anonymous public certificate check usage (Phase 1 lead gen). No PDF / extract retained.
CREATE TABLE "PublicCheckUsage" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "emailConsentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicCheckUsage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PublicCheckUsage_createdAt_idx" ON "PublicCheckUsage"("createdAt");
CREATE INDEX "PublicCheckUsage_email_createdAt_idx" ON "PublicCheckUsage"("email", "createdAt");
