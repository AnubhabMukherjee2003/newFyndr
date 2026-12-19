ALTER TABLE "MembershipPlan"
  ADD COLUMN "swipeLimit" INTEGER NOT NULL DEFAULT -1 CHECK ("swipeLimit" >= -1),
  ADD COLUMN "interestLimit" INTEGER NOT NULL DEFAULT -1 CHECK ("interestLimit" >= -1),
  ADD COLUMN "canSeeWhoLiked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "adsVisible" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "canRewindSwipe" BOOLEAN NOT NULL DEFAULT false;

-- Structured entitlements supersede the legacy feature descriptions. Existing
-- plan prices and other administrator-managed fields are left untouched.
UPDATE "MembershipPlan" SET
  "canSeeWhoLiked" = (id IN ('premium', 'pro')),
  "adsVisible" = (id = 'free'),
  "canRewindSwipe" = (id IN ('premium', 'pro'));

INSERT INTO "MembershipPlan" (id, name, description, "pricePaise", interval, features, published, popular, position, "canSeeWhoLiked", "adsVisible", "canRewindSwipe")
VALUES
  ('free', 'Free', 'Basic profile discovery and matching.', 0, 'month', ARRAY['Profile creation','Profile discovery','Receive interests','Chat after mutual acceptance'], true, false, 3, false, true, false),
  ('premium', 'Premium', 'More ways to discover and connect.', 0, 'month', ARRAY['Unlimited daily swipes','See who liked you','Swipe rewind','Ad-free experience'], true, true, 1, true, false, true),
  ('pro', 'Pro', 'Unlimited ways to discover and connect.', 0, 'month', ARRAY['Unlimited daily swipes','Unlimited daily interests','See who liked you','Swipe rewind','Ad-free experience'], true, false, 2, true, false, true)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE "MembershipGrant" ALTER COLUMN "expiresAt" DROP NOT NULL;
ALTER TABLE "MembershipGrant" DROP CONSTRAINT IF EXISTS "MembershipGrant_expiresAt_check";
ALTER TABLE "MembershipGrant" ADD CONSTRAINT "MembershipGrant_expiry_after_start"
  CHECK ("expiresAt" IS NULL OR "expiresAt" > "startsAt");

ALTER TABLE "SwipeEvent" ADD COLUMN "isInterest" BOOLEAN NOT NULL DEFAULT false;
UPDATE "SwipeEvent" e SET "isInterest" = true
WHERE EXISTS (
  SELECT 1 FROM "Interaction" i
  WHERE i."senderId" = e."userId" AND i."receiverId" = e."targetId"
    AND (i.type IN ('LIKE','MATCH') OR i."superLike")
);

-- Expired open grants no longer occupy the one-open-grant constraint; retain
-- them as history before assigning fallback Free grants.
UPDATE "MembershipGrant"
SET "endedAt" = "expiresAt"
WHERE "endedAt" IS NULL AND "expiresAt" IS NOT NULL AND "expiresAt" <= CURRENT_TIMESTAMP;

INSERT INTO "MembershipGrant" (id, "userId", "planId", "startsAt", "expiresAt", "endedAt")
SELECT 'free-backfill-' || u.id, u.id, 'free', u."createdAt", NULL, NULL
FROM "User" u
WHERE u.role = 'USER'
  AND NOT EXISTS (
    SELECT 1 FROM "MembershipGrant" g
    WHERE g."userId" = u.id AND g."endedAt" IS NULL
      AND (g."expiresAt" IS NULL OR g."expiresAt" > CURRENT_TIMESTAMP)
  )
ON CONFLICT (id) DO NOTHING;
