import { Resend } from "resend";
import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";

export async function sendSignupOtpEmail(to: string, otp: string) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) throw new AppError(503, "Email verification is not configured");
  const resend = new Resend(env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: "Verify your Fyndr email",
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6"><h2>Verify your email</h2><p>Your Fyndr verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${otp}</p><p>This code expires in ${env.SIGNUP_OTP_TTL_MINUTES} minutes. Do not share it with anyone.</p><p>If you did not request this code, you can ignore this email.</p></div>`,
  });
  if (error) throw new AppError(502, "Unable to send the verification email");
}
