ALTER TABLE "SoilTestRecord" ADD COLUMN "recordedByUserId" TEXT;
CREATE INDEX "SoilTestRecord_recordedByUserId_testDate_idx" ON "SoilTestRecord"("recordedByUserId", "testDate");
CREATE TABLE "SoilFieldInspector" (
  "id" TEXT NOT NULL,
  "fieldId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "assignedByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SoilFieldInspector_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SoilFieldInspector_fieldId_userId_key" ON "SoilFieldInspector"("fieldId", "userId");
CREATE INDEX "SoilFieldInspector_userId_createdAt_idx" ON "SoilFieldInspector"("userId", "createdAt");
ALTER TABLE "SoilFieldInspector" ADD CONSTRAINT "SoilFieldInspector_fieldId_fkey"
  FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SoilFieldInspector" ADD CONSTRAINT "SoilFieldInspector_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
