CREATE TABLE "JobGroup" (
  "id" SERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" TEXT NOT NULL,
  "isScope" BOOLEAN NOT NULL,
  "template" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX "JobGroup_userId_isScope_title_key" ON "JobGroup"("userId", "isScope", "title");

-- Nur neue Stellen dürfen später weitere Fundorte erhalten.
ALTER TABLE "JobListing" ADD COLUMN "scopeIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
  ADD COLUMN "trackScopes" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "JobListing" ALTER COLUMN "trackScopes" SET DEFAULT true;
CREATE INDEX "JobListing_scopeIds_idx" ON "JobListing" USING GIN ("scopeIds");
