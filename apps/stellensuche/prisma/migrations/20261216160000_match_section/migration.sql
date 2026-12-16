ALTER TABLE "JobListingMatch" ADD COLUMN "section" TEXT
  CHECK ("section" IN ('main', 'regional', 'semantic'));
