CREATE TABLE "SoilTestRecord" (
  "id" TEXT NOT NULL,
  "fieldId" TEXT NOT NULL,
  "testDate" TIMESTAMP(3) NOT NULL,
  "sourceType" TEXT NOT NULL DEFAULT 'FARMER_ENTERED',
  "labName" TEXT,
  "sampleId" TEXT,
  "ph" DOUBLE PRECISION,
  "nitrogen" DOUBLE PRECISION,
  "nitrogenUnit" TEXT,
  "phosphorus" DOUBLE PRECISION,
  "phosphorusUnit" TEXT,
  "potassium" DOUBLE PRECISION,
  "potassiumUnit" TEXT,
  "organicMatter" DOUBLE PRECISION,
  "organicMatterUnit" TEXT DEFAULT '%',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SoilTestRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SoilTestRecord_fieldId_testDate_idx" ON "SoilTestRecord"("fieldId", "testDate");
ALTER TABLE "SoilTestRecord" ADD CONSTRAINT "SoilTestRecord_fieldId_fkey"
  FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE CASCADE ON UPDATE CASCADE;
