ALTER TABLE "MembershipPlan" ADD COLUMN "matchLimit" INTEGER NOT NULL DEFAULT -1;
ALTER TABLE "MembershipPlan" ADD CONSTRAINT "membership_match_limit" CHECK ("matchLimit" >= -1);
UPDATE "MembershipPlan" SET "swipeLimit" = -1 WHERE "pricePaise" > 0;

CREATE TABLE "MatchEvent" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MatchEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MatchEvent_userId_createdAt_idx" ON "MatchEvent"("userId", "createdAt");
ALTER TABLE "MatchEvent" ADD CONSTRAINT "MatchEvent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing mutual matches count toward the UTC day on which they formed.
INSERT INTO "MatchEvent" ("id", "userId", "createdAt")
SELECT 'match-backfill-' || id, "senderId", "updatedAt"
FROM "Interaction" WHERE type = 'MATCH';
