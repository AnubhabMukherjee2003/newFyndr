import { IdentityVerificationStatus } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { createDigilockerSession, getDigilockerStatus, newVerificationId } from "./cashfree.client";
import { resolveIdentityStatus } from "./identityVerification.rules";

function statusResponse(status: IdentityVerificationStatus, verifiedAt: Date | null) {
  return { status, isVerified: status === IdentityVerificationStatus.VERIFIED, verifiedAt };
}

export async function start(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { identityVerificationStatus: true } });
  if (!user) throw new AppError(404, "User not found");
  if (user.identityVerificationStatus === IdentityVerificationStatus.VERIFIED) throw new AppError(409, "Identity is already verified");
  if (user.identityVerificationStatus === IdentityVerificationStatus.PENDING) throw new AppError(409, "An identity verification is already pending");

  const verificationId = newVerificationId();
  const reserved = await prisma.user.updateMany({
    where: { id: userId, identityVerificationStatus: { notIn: [IdentityVerificationStatus.PENDING, IdentityVerificationStatus.VERIFIED] } },
    data: { identityVerificationStatus: IdentityVerificationStatus.PENDING, identityVerifiedAt: null, cashfreeVerificationId: verificationId, cashfreeReferenceId: null },
  });
  if (reserved.count !== 1) throw new AppError(409, "An identity verification is already pending");

  try {
    const session = await createDigilockerSession(verificationId);
    await prisma.user.updateMany({ where: { id: userId, cashfreeVerificationId: verificationId }, data: { cashfreeReferenceId: session.referenceId } });
    return { status: IdentityVerificationStatus.PENDING, redirectUrl: session.url };
  } catch (error) {
    await prisma.user.updateMany({
      where: { id: userId, cashfreeVerificationId: verificationId, identityVerificationStatus: IdentityVerificationStatus.PENDING },
      data: { identityVerificationStatus: IdentityVerificationStatus.FAILED },
    });
    throw error;
  }
}

export async function getStoredStatus(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { identityVerificationStatus: true, identityVerifiedAt: true } });
  if (!user) throw new AppError(404, "User not found");
  return statusResponse(user.identityVerificationStatus, user.identityVerifiedAt);
}

export async function refreshStatus(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { identityVerificationStatus: true, identityVerifiedAt: true, cashfreeVerificationId: true },
  });
  if (!user) throw new AppError(404, "User not found");
  if (user.identityVerificationStatus === IdentityVerificationStatus.VERIFIED) return statusResponse(user.identityVerificationStatus, user.identityVerifiedAt);
  if (!user.cashfreeVerificationId) throw new AppError(400, "No identity verification session exists");

  const verificationId = user.cashfreeVerificationId;
  const provider = await getDigilockerStatus(verificationId);
  const nextStatus = resolveIdentityStatus(provider.status, provider.documentRequested, provider.documentConsent);
  const verifiedAt = nextStatus === IdentityVerificationStatus.VERIFIED ? new Date() : null;

  await prisma.user.updateMany({
    where: { id: userId, cashfreeVerificationId: verificationId, identityVerificationStatus: { not: IdentityVerificationStatus.VERIFIED } },
    data: { identityVerificationStatus: nextStatus, identityVerifiedAt: verifiedAt },
  });
  return getStoredStatus(userId);
}
