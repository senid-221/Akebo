ALTER TABLE "DiseaseReport"
ADD COLUMN "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING',
ADD COLUMN "reviewNotes" TEXT,
ADD COLUMN "reviewedAt" TIMESTAMP(3),
ADD COLUMN "reviewedByEmail" TEXT;

CREATE INDEX "DiseaseReport_reviewStatus_observedAt_idx"
ON "DiseaseReport"("reviewStatus", "observedAt");

CREATE TABLE "FarmNotification" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'INFO',
    "readAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FarmNotification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FarmNotification_userId_readAt_createdAt_idx"
ON "FarmNotification"("userId", "readAt", "createdAt");

ALTER TABLE "FarmNotification"
ADD CONSTRAINT "FarmNotification_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
