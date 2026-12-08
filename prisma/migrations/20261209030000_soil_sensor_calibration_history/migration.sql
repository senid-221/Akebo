CREATE TABLE "SoilSensorCalibration" (
  "id" TEXT NOT NULL,
  "deviceId" TEXT NOT NULL,
  "parameter" TEXT NOT NULL,
  "sensorValue" DOUBLE PRECISION NOT NULL,
  "referenceValue" DOUBLE PRECISION NOT NULL,
  "unit" TEXT NOT NULL,
  "referenceMethod" TEXT NOT NULL,
  "observedAt" TIMESTAMP(3) NOT NULL,
  "notes" TEXT,
  "recordedByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SoilSensorCalibration_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SoilSensorCalibration_deviceId_parameter_observedAt_idx"
  ON "SoilSensorCalibration"("deviceId", "parameter", "observedAt");
CREATE INDEX "SoilSensorCalibration_recordedByUserId_createdAt_idx"
  ON "SoilSensorCalibration"("recordedByUserId", "createdAt");
ALTER TABLE "SoilSensorCalibration"
  ADD CONSTRAINT "SoilSensorCalibration_deviceId_fkey"
  FOREIGN KEY ("deviceId") REFERENCES "SoilSensorDevice"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
