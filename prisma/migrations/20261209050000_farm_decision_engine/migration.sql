CREATE TABLE "FarmRecommendation" (
  "id" TEXT NOT NULL,
  "farmId" TEXT NOT NULL,
  "fieldId" TEXT,
  "key" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
  "title" TEXT NOT NULL,
  "rationale" TEXT NOT NULL,
  "nextAction" TEXT NOT NULL,
  "evidence" JSONB NOT NULL,
  "missingData" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "dueDate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FarmRecommendation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FarmRecommendation_farmId_key_key" ON "FarmRecommendation"("farmId", "key");
CREATE INDEX "FarmRecommendation_farmId_status_priority_idx" ON "FarmRecommendation"("farmId", "status", "priority");
CREATE INDEX "FarmRecommendation_fieldId_createdAt_idx" ON "FarmRecommendation"("fieldId", "createdAt");

ALTER TABLE "FarmRecommendation" ADD CONSTRAINT "FarmRecommendation_farmId_fkey"
FOREIGN KEY ("farmId") REFERENCES "Farm"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FarmRecommendation" ADD CONSTRAINT "FarmRecommendation_fieldId_fkey"
FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE SET NULL ON UPDATE CASCADE;
