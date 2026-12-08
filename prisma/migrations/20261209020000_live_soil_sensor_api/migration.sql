CREATE TABLE "SoilSensorDevice" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'CUSTOM_IOT',
  "model" TEXT,
  "serialNumber" TEXT,
  "secretHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "lastSeenAt" TIMESTAMP(3),
  "fieldId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SoilSensorDevice_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SoilSensorReading" (
  "id" TEXT NOT NULL,
  "deviceId" TEXT NOT NULL,
  "measuredAt" TIMESTAMP(3) NOT NULL,
  "ph" DOUBLE PRECISION,
  "nitrogen" DOUBLE PRECISION,
  "nitrogenUnit" TEXT,
  "phosphorus" DOUBLE PRECISION,
  "phosphorusUnit" TEXT,
  "potassium" DOUBLE PRECISION,
  "potassiumUnit" TEXT,
  "moisture" DOUBLE PRECISION,
  "moistureUnit" TEXT,
  "temperature" DOUBLE PRECISION,
  "temperatureUnit" TEXT,
  "ec" DOUBLE PRECISION,
  "ecUnit" TEXT,
  "calibrationStatus" TEXT,
  "measurementMethod" TEXT,
  "rawPayload" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SoilSensorReading_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SoilSensorDevice_secretHash_key" ON "SoilSensorDevice"("secretHash");
CREATE INDEX "SoilSensorDevice_fieldId_status_idx" ON "SoilSensorDevice"("fieldId", "status");
CREATE INDEX "SoilSensorReading_deviceId_measuredAt_idx" ON "SoilSensorReading"("deviceId", "measuredAt");
ALTER TABLE "SoilSensorDevice" ADD CONSTRAINT "SoilSensorDevice_fieldId_fkey"
  FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SoilSensorReading" ADD CONSTRAINT "SoilSensorReading_deviceId_fkey"
  FOREIGN KEY ("deviceId") REFERENCES "SoilSensorDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
