INSERT INTO "MembershipPlan" (id,name,description,"pricePaise",interval,features,published,popular,position)
VALUES ('free','Free','Create your profile and discover people.',0,'month',ARRAY['Profile creation','Chat after a match'],true,false,3)
ON CONFLICT (id) DO UPDATE SET "pricePaise"=0,published=true;
ALTER TABLE "MembershipPlan" ADD CONSTRAINT "default_free_plan" CHECK (id <> 'free' OR ("pricePaise"=0 AND published));
CREATE TABLE "MembershipGrant" (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "planId" TEXT NOT NULL REFERENCES "MembershipPlan"(id) ON DELETE RESTRICT,
  "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "endedAt" TIMESTAMP(3),
  CHECK ("expiresAt" > "startsAt"),
  CHECK ("endedAt" IS NULL OR "endedAt" >= "startsAt")
);
CREATE INDEX "MembershipGrant_userId_startsAt_idx" ON "MembershipGrant" ("userId","startsAt");
CREATE UNIQUE INDEX "MembershipGrant_one_open" ON "MembershipGrant" ("userId") WHERE "endedAt" IS NULL;
CREATE TABLE "PlanDiscount" (
  id TEXT PRIMARY KEY,
  "planId" TEXT NOT NULL REFERENCES "MembershipPlan"(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('percent','fixed')),
  value INTEGER NOT NULL CHECK (value > 0 AND (kind <> 'percent' OR value <= 100)),
  "startsAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  CHECK ("expiresAt" > "startsAt")
);
CREATE INDEX "PlanDiscount_planId_idx" ON "PlanDiscount" ("planId");
