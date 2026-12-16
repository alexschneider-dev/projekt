ALTER TABLE "JobGroup" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false,
    ADD CONSTRAINT "JobGroup_archive_check" CHECK (NOT "archived" OR (NOT "active" AND NOT "isScope"));

CREATE UNIQUE INDEX "JobListing_userId_id_key" ON "JobListing"("userId", "id");

CREATE TABLE "JobListingMatch" (
    "userId" TEXT NOT NULL,
    "listingId" INTEGER NOT NULL,
    "scopeId" INTEGER NOT NULL,
    "termId" INTEGER NOT NULL,
    PRIMARY KEY ("userId", "listingId", "scopeId", "termId"),
    FOREIGN KEY ("userId", "listingId") REFERENCES "JobListing"("userId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY ("userId", "scopeId") REFERENCES "JobGroup"("userId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY ("userId", "termId") REFERENCES "JobGroup"("userId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "JobListingMatch_userId_termId_scopeId_listingId_idx"
    ON "JobListingMatch"("userId", "termId", "scopeId", "listingId");
