CREATE UNIQUE INDEX "JobGroup_userId_id_key" ON "JobGroup"("userId", "id");

CREATE TABLE "JobCombinationResult" (
    "userId" TEXT NOT NULL,
    "scopeId" INTEGER NOT NULL,
    "termId" INTEGER NOT NULL,
    "lastFetchedAt" TIMESTAMP(3) NOT NULL,
    "lastResultCount" INTEGER,
    "lastScannedPages" INTEGER NOT NULL,
    "lastTotalPages" INTEGER,
    "lastScannedCount" INTEGER NOT NULL,
    "lastScanComplete" BOOLEAN NOT NULL,
    PRIMARY KEY ("userId", "scopeId", "termId"),
    FOREIGN KEY ("userId", "scopeId") REFERENCES "JobGroup"("userId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY ("userId", "termId") REFERENCES "JobGroup"("userId", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "JobCombinationResult_userId_lastFetchedAt_idx"
    ON "JobCombinationResult"("userId", "lastFetchedAt");
