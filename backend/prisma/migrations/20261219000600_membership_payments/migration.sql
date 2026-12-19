CREATE TABLE "MembershipPayment" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "planId" TEXT NOT NULL,
    "planName" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "providerLinkId" TEXT,
    "providerPaymentId" TEXT,
    "checkoutUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    CONSTRAINT "MembershipPayment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MembershipPayment_amount_check" CHECK ("amountPaise" > 0),
    CONSTRAINT "MembershipPayment_status_check" CHECK ("status" IN ('pending','paid','expired','cancelled','refunded'))
);
CREATE UNIQUE INDEX "MembershipPayment_providerLinkId_key" ON "MembershipPayment"("providerLinkId");
CREATE UNIQUE INDEX "MembershipPayment_providerPaymentId_key" ON "MembershipPayment"("providerPaymentId");
CREATE INDEX "MembershipPayment_userId_createdAt_idx" ON "MembershipPayment"("userId","createdAt");
CREATE UNIQUE INDEX "MembershipPayment_one_pending_per_user" ON "MembershipPayment"("userId") WHERE "status" = 'pending' AND "userId" IS NOT NULL;
ALTER TABLE "MembershipPayment" ADD CONSTRAINT "MembershipPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MembershipPayment" ADD CONSTRAINT "MembershipPayment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "MembershipPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
