import { Resend } from "resend";
import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";
import { EmailOtpPurpose } from "@prisma/client";

export async function sendOtpEmail(to:string, otp:string, purpose:EmailOtpPurpose) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) throw new AppError(503, "Email verification is not configured");
  const resend=new Resend(env.RESEND_API_KEY);
  const subject=purpose==="LOGIN_EMAIL"?"Sign in to Match":"Verify your Match email";
  const {error}=await resend.emails.send({
    from:env.EMAIL_FROM,to,subject,
    html:`<div style="font-family:Arial,sans-serif;line-height:1.6"><h2>${subject}</h2><p>Your Match code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${otp}</p><p>This code expires in ${env.SIGNUP_OTP_TTL_MINUTES} minutes. Do not share it with anyone.</p><p>If you did not request this code, you can ignore this email.</p></div>`,
  });
  if(error)throw new AppError(502,"Unable to send the verification email");
}
