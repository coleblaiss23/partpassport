-- Per-org daily usage rollups + site-wide public verify counts

CREATE TABLE "OrgActivityDaily" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "checksRun" INTEGER NOT NULL DEFAULT 0,
    "certificateUploads" INTEGER NOT NULL DEFAULT 0,
    "partsRegistered" INTEGER NOT NULL DEFAULT 0,
    "apiCalls" INTEGER NOT NULL DEFAULT 0,
    "wasActive" BOOLEAN NOT NULL DEFAULT false,
    "activeActorIds" TEXT NOT NULL DEFAULT '[]',
    "activeUserCount" INTEGER NOT NULL DEFAULT 0,
    "aiCalls" INTEGER NOT NULL DEFAULT 0,
    "aiInputTokens" INTEGER NOT NULL DEFAULT 0,
    "aiOutputTokens" INTEGER NOT NULL DEFAULT 0,
    "estimatedAiCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrgActivityDaily_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OrgActivityDaily_organizationId_date_key" ON "OrgActivityDaily"("organizationId", "date");
CREATE INDEX "OrgActivityDaily_date_idx" ON "OrgActivityDaily"("date");
CREATE INDEX "OrgActivityDaily_organizationId_date_idx" ON "OrgActivityDaily"("organizationId", "date");

ALTER TABLE "OrgActivityDaily" ADD CONSTRAINT "OrgActivityDaily_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SiteActivityDaily" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "verifyViews" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteActivityDaily_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SiteActivityDaily_date_key" ON "SiteActivityDaily"("date");
