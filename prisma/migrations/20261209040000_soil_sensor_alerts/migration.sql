CREATE TABLE "SoilSensorAlert" (
  "id" TEXT NOT NULL,
  "deviceId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "severity" TEXT NOT NULL DEFAULT 'WARNING',
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "occurrences" INTEGER NOT NULL DEFAULT 1,
  "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SoilSensorAlert_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SoilSensorAlert_deviceId_code_key" ON "SoilSensorAlert"("deviceId", "code");
CREATE INDEX "SoilSensorAlert_deviceId_status_lastSeenAt_idx" ON "SoilSensorAlert"("deviceId", "status", "lastSeenAt");
ALTER TABLE "SoilSensorAlert" ADD CONSTRAINT "SoilSensorAlert_deviceId_fkey"
FOREIGN KEY ("deviceId") REFERENCES "SoilSensorDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
