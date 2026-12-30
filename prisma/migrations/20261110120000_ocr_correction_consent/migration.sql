-- Opt-in OCR correction capture (field values + document hash only)

ALTER TABLE "Organization" ADD COLUMN "ocrCorrectionConsent" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "OcrCorrection" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "originalValue" TEXT,
    "correctedValue" TEXT,
    "originalConfidence" DOUBLE PRECISION,
    "readerModel" TEXT,
    "documentSha256" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OcrCorrection_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OcrCorrection_organizationId_createdAt_idx" ON "OcrCorrection"("organizationId", "createdAt");
CREATE INDEX "OcrCorrection_fieldName_createdAt_idx" ON "OcrCorrection"("fieldName", "createdAt");
CREATE INDEX "OcrCorrection_documentSha256_idx" ON "OcrCorrection"("documentSha256");

ALTER TABLE "OcrCorrection" ADD CONSTRAINT "OcrCorrection_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
