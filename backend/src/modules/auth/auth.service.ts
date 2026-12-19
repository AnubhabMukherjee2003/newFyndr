import bcrypt from "bcrypt";
import jwt    from "jsonwebtoken";
import { prisma } from "../../lib/prisma";
import { env }    from "../../config/env";
import { AppError } from "../../middleware/errorHandler";
import { JwtPayload } from "../../middleware/auth";
import { Prisma } from "@prisma/client";
import { issueSignupOtp, resendSignupOtp as resendEmailOtp, verifySignupOtp as verifyEmailOtp, requestLoginOtp, verifyLoginOtp } from "./emailOtp.service";

export async function register(name: string, email: string, password: string) {
  const emailLower = email.toLowerCase().trim();
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await prisma.$transaction(async (tx) => {
      const free = await tx.membershipPlan.findUniqueOrThrow({ where: { id: "free" } });
      if (!free.published || free.pricePaise !== 0) throw new AppError(500, "Default Free plan is not configured");
      return tx.user.create({
        data: {
          name, email: emailLower, passwordHash, emailVerified: false,
          membershipGrants: { create: { planId: free.id, startsAt: new Date(), expiresAt: null } },
        },
      });
    });
    try {
      await issueSignupOtp(user.id, emailLower);
    } catch (error) {
      await prisma.user.deleteMany({ where: { id: user.id, emailVerified: false } });
      throw error;
    }
    return { emailVerificationRequired: true as const, email: emailLower };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new AppError(409, "Email already registered");
    throw error;
  }
}

export async function login(email: string, password: string) {
  const emailLower = email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email: emailLower } });
  if (!user || !user.isActive) throw new AppError(401, "Invalid credentials");

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) throw new AppError(401, "Invalid credentials");
  if (!user.emailVerified) throw new AppError(403, "Verify your email before signing in", "EMAIL_VERIFICATION_REQUIRED");

  return signTokens(user.id, user.role as "USER" | "ADMIN");
}

export async function refresh(refreshToken: string) {
  try {
    const payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as JwtPayload;
    // Verify user still exists
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user || !user.isActive) throw new AppError(401, "User not found");
    if (!user.emailVerified) throw new AppError(401, "Email verification required");
    
    return signTokens(user.id, user.role as "USER" | "ADMIN");
  } catch (e) {
    throw new AppError(401, "Invalid or expired refresh token");
  }
}

export async function resendSignupOtp(email: string) {
  await resendEmailOtp(email);
}

export async function verifySignupOtp(email: string, otp: string) {
  const { userId, role } = await verifyEmailOtp(email, otp);
  return signTokens(userId, role);
}

export function requestEmailLoginOtp(email:string){return requestLoginOtp(email);}
export async function verifyEmailLoginOtp(email:string,otp:string){
  const {userId,role}=await verifyLoginOtp(email,otp);
  return signTokens(userId,role);
}

function signTokens(userId: string, role: "USER" | "ADMIN") {
  const accessToken = jwt.sign(
    { userId, role },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as any }
  );
  const refreshToken = jwt.sign(
    { userId, role },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN as any }
  );
  return { accessToken, refreshToken };
}
