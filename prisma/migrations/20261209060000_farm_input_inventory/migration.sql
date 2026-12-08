CREATE TABLE "FarmInput" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "quantity" DOUBLE PRECISION NOT NULL,
  "usedQuantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "unitCostRwf" DECIMAL(12,2) NOT NULL,
  "purchasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "supplier" TEXT,
  "notes" TEXT,
  "fieldId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FarmInput_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FarmInput_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "FarmInput_fieldId_purchasedAt_idx" ON "FarmInput"("fieldId", "purchasedAt");
CREATE INDEX "FarmInput_category_purchasedAt_idx" ON "FarmInput"("category", "purchasedAt");
