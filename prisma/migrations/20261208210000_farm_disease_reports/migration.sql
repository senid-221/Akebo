CREATE TABLE "DiseaseReport" (
    "id" TEXT NOT NULL,
    "crop" TEXT NOT NULL,
    "suspectedIssue" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'MODERATE',
    "symptoms" TEXT NOT NULL,
    "affectedArea" DOUBLE PRECISION,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "farmId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DiseaseReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DiseaseReport_farmId_status_idx" ON "DiseaseReport"("farmId", "status");
CREATE INDEX "DiseaseReport_crop_observedAt_idx" ON "DiseaseReport"("crop", "observedAt");
ALTER TABLE "DiseaseReport" ADD CONSTRAINT "DiseaseReport_farmId_fkey"
FOREIGN KEY ("farmId") REFERENCES "Farm"("id") ON DELETE CASCADE ON UPDATE CASCADE;
