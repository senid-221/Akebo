CREATE TABLE "Farm" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "district" TEXT,
  "sector" TEXT,
  "village" TEXT,
  "latitude" DOUBLE PRECISION,
  "longitude" DOUBLE PRECISION,
  "areaHectare" DOUBLE PRECISION,
  "ownerId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Farm_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Field" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "areaHectare" DOUBLE PRECISION,
  "soilType" TEXT,
  "farmId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Field_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CropCycle" (
  "id" TEXT NOT NULL,
  "crop" TEXT NOT NULL,
  "variety" TEXT,
  "plantingDate" TIMESTAMP(3),
  "expectedHarvestDate" TIMESTAMP(3),
  "actualHarvestDate" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'PLANNED',
  "fieldId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CropCycle_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FarmTask" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "dueDate" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "fieldId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FarmTask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FarmExpense" (
  "id" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "description" TEXT,
  "amountRwf" DECIMAL(12,2) NOT NULL,
  "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "fieldId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FarmExpense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Harvest" (
  "id" TEXT NOT NULL,
  "crop" TEXT NOT NULL,
  "quantityKg" DECIMAL(12,2) NOT NULL,
  "harvestDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "saleAmountRwf" DECIMAL(12,2),
  "fieldId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Harvest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Farm_ownerId_idx" ON "Farm"("ownerId");
CREATE INDEX "Farm_district_sector_idx" ON "Farm"("district", "sector");
CREATE INDEX "Field_farmId_idx" ON "Field"("farmId");
CREATE INDEX "CropCycle_fieldId_status_idx" ON "CropCycle"("fieldId", "status");
CREATE INDEX "FarmTask_fieldId_dueDate_idx" ON "FarmTask"("fieldId", "dueDate");
CREATE INDEX "FarmTask_status_idx" ON "FarmTask"("status");
CREATE INDEX "FarmExpense_fieldId_expenseDate_idx" ON "FarmExpense"("fieldId", "expenseDate");
CREATE INDEX "Harvest_fieldId_harvestDate_idx" ON "Harvest"("fieldId", "harvestDate");

ALTER TABLE "Field" ADD CONSTRAINT "Field_farmId_fkey" FOREIGN KEY ("farmId") REFERENCES "Farm"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CropCycle" ADD CONSTRAINT "CropCycle_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FarmTask" ADD CONSTRAINT "FarmTask_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FarmExpense" ADD CONSTRAINT "FarmExpense_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Harvest" ADD CONSTRAINT "Harvest_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE CASCADE ON UPDATE CASCADE;
