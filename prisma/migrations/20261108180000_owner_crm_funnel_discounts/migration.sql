-- Owner CRM: first-party funnel hits + discount codes

CREATE TABLE "FunnelHit" (
    "id" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "path" TEXT,
    "props" TEXT,
    "sessionKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FunnelHit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FunnelHit_event_createdAt_idx" ON "FunnelHit"("event", "createdAt");
CREATE INDEX "FunnelHit_createdAt_idx" ON "FunnelHit"("createdAt");
CREATE INDEX "FunnelHit_sessionKey_event_idx" ON "FunnelHit"("sessionKey", "event");

CREATE TABLE "DiscountCode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "percentOff" INTEGER NOT NULL,
    "maxRedemptions" INTEGER,
    "redemptionCount" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMP(3),
    "notes" TEXT,
    "stripeCouponId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscountCode_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiscountCode_code_key" ON "DiscountCode"("code");
CREATE INDEX "DiscountCode_active_expiresAt_idx" ON "DiscountCode"("active", "expiresAt");
