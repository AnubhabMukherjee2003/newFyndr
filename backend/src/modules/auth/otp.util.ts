import crypto from "node:crypto";
import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";

export function generateEmailOtp() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashEmailOtp(email: string, otp: string, purpose = "SIGNUP_EMAIL_VERIFY") {
  if (!env.OTP_HMAC_SECRET) throw new AppError(503, "Email verification is not configured");
  return crypto.createHmac("sha256", env.OTP_HMAC_SECRET)
    .update(`${email.trim().toLowerCase()}:${purpose}:${otp}`)
    .digest("hex");
}

export function safeEqualHex(a: string, b: string) {
  if (!/^[a-f\d]{64}$/i.test(a) || !/^[a-f\d]{64}$/i.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
