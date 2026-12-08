CREATE TABLE "AgricultureAlert" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "crop" TEXT,
    "level" TEXT NOT NULL DEFAULT 'ADVISORY',
    "issuedByEmail" TEXT NOT NULL,
    "sourceReportId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AgricultureAlert_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AgricultureAlert_district_createdAt_idx"
ON "AgricultureAlert"("district", "createdAt");

CREATE INDEX "AgricultureAlert_expiresAt_idx"
ON "AgricultureAlert"("expiresAt");

ALTER TABLE "AgricultureAlert"
ADD CONSTRAINT "AgricultureAlert_sourceReportId_fkey"
FOREIGN KEY ("sourceReportId") REFERENCES "DiseaseReport"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
