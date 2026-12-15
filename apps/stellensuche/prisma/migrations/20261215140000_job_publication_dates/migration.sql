-- Keine Rückdatierung bestehender Stellen auf ihr Importdatum.
ALTER TABLE "JobListing"
  ADD COLUMN "publishedAt" TIMESTAMP(3),
  ADD COLUMN "validThrough" TIMESTAMP(3);

CREATE INDEX "JobListing_userId_publishedAt_idx" ON "JobListing"("userId", "publishedAt");
