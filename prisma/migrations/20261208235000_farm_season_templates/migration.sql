CREATE TABLE "FarmSeasonTemplate" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "crop" TEXT,
  "tasks" JSONB NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FarmSeasonTemplate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FarmSeasonTemplate_userId_updatedAt_idx" ON "FarmSeasonTemplate"("userId", "updatedAt");
ALTER TABLE "FarmSeasonTemplate" ADD CONSTRAINT "FarmSeasonTemplate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
