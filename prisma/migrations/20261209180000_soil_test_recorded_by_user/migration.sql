ALTER TABLE "SoilTestRecord"
  ADD CONSTRAINT "SoilTestRecord_recordedByUserId_fkey"
  FOREIGN KEY ("recordedByUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
