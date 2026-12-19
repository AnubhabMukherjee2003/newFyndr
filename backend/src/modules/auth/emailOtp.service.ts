import { EmailOtpPurpose, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { env } from "../../config/env";
import { generateEmailOtp, hashEmailOtp, safeEqualHex } from "./otp.util";
import { sendSignupOtpEmail } from "./email.service";

const PURPOSE = EmailOtpPurpose.SIGNUP_EMAIL_VERIFY;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

async function prepareOtp(userId: string, email: string) {
  if (!env.OTP_HMAC_SECRET || !env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new AppError(503, "Email verification is not configured");
  }
  const otp = generateEmailOtp();
  const now = new Date();
  const row = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId }, select: { emailVerified: true } });
    if (!user || user.emailVerified) return null;
    const recent = await tx.emailOtp.count({ where: { userId, purpose: PURPOSE, lastSentAt: { gt: new Date(now.getTime() - 60 * 60 * 1000) } } });
    if (recent >= MAX_SENDS_PER_HOUR) throw new AppError(429, "Too many verification emails. Try again later.");
    const latest = await tx.emailOtp.findFirst({ where: { userId, purpose: PURPOSE }, orderBy: { createdAt: "desc" } });
    const cooldownMs = env.SIGNUP_OTP_RESEND_COOLDOWN_SECONDS * 1000;
    if (latest && now.getTime() - latest.lastSentAt.getTime() < cooldownMs) {
      throw new AppError(429, "Please wait before requesting another verification email");
    }
    await tx.emailOtp.updateMany({ where: { userId, purpose: PURPOSE, consumedAt: null }, data: { consumedAt: now } });
    return tx.emailOtp.create({
      data: {
        userId,
        email,
        purpose: PURPOSE,
        otpHash: hashEmailOtp(email, otp),
        expiresAt: new Date(now.getTime() + env.SIGNUP_OTP_TTL_MINUTES * 60 * 1000),
        lastSentAt: now,
      },
      select: { id: true },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  if (!row) return;
  try {
    await sendSignupOtpEmail(email, otp);
  } catch (error) {
    await prisma.emailOtp.updateMany({ where: { id: row.id, consumedAt: null }, data: { consumedAt: new Date() } });
    throw error instanceof AppError ? error : new AppError(502, "Unable to send the verification email");
  }
}

export async function issueSignupOtp(userId: string, email: string) {
  await prepareOtp(userId, email);
}

export async function resendSignupOtp(emailInput: string) {
  if (!env.OTP_HMAC_SECRET || !env.RESEND_API_KEY || !env.EMAIL_FROM) throw new AppError(503, "Email verification is not configured");
  const email = emailInput.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, emailVerified: true } });
  if (!user || user.emailVerified) return;
  try {
    await prepareOtp(user.id, email);
  } catch (error) {
    // Keep the resend contract generic; cooldown and delivery outcomes must not reveal account state.
    if (error instanceof AppError && [429, 502].includes(error.statusCode)) return;
    throw error;
  }
}

export async function verifySignupOtp(emailInput: string, otp: string) {
  const email = emailInput.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true, emailVerified: true } });
  if (!user) throw new AppError(400, "Invalid or expired verification code");
  if (user.emailVerified) throw new AppError(400, "Invalid or expired verification code");

  const now = new Date();
  const record = await prisma.emailOtp.findFirst({
    where: { userId: user.id, email, purpose: PURPOSE, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!record || record.expiresAt <= now || record.attempts >= MAX_ATTEMPTS) {
    throw new AppError(400, "Invalid or expired verification code");
  }
  if (!safeEqualHex(record.otpHash, hashEmailOtp(email, otp))) {
    await prisma.emailOtp.updateMany({ where: { id: record.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } } });
    throw new AppError(400, "Invalid or expired verification code");
  }

  const consumed = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
    const current = await tx.emailOtp.findUnique({ where: { id: record.id } });
    if (!current || current.consumedAt || current.expiresAt <= new Date() || current.attempts >= MAX_ATTEMPTS || !safeEqualHex(current.otpHash, hashEmailOtp(email, otp))) return false;
    const result = await tx.emailOtp.updateMany({ where: { id: current.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: MAX_ATTEMPTS } }, data: { consumedAt: new Date() } });
    if (result.count !== 1) return false;
    await tx.emailOtp.updateMany({ where: { userId: user.id, purpose: PURPOSE, consumedAt: null }, data: { consumedAt: new Date() } });
    await tx.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    return true;
  });
  if (!consumed) throw new AppError(400, "Invalid or expired verification code");
  return { userId: user.id, role: user.role as "USER" | "ADMIN" };
}
