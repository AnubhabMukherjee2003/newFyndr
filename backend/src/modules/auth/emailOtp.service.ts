import { EmailOtpPurpose, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { env } from "../../config/env";
import { generateEmailOtp, hashEmailOtp, safeEqualHex } from "./otp.util";
import { sendOtpEmail } from "./email.service";

const SIGNUP = EmailOtpPurpose.SIGNUP_EMAIL_VERIFY;
const LOGIN = EmailOtpPurpose.LOGIN_EMAIL;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

function configured() {
  if (!env.OTP_HMAC_SECRET || !env.RESEND_API_KEY || !env.EMAIL_FROM)
    throw new AppError(503, "Email verification is not configured");
}
function eligible(user: {emailVerified:boolean; isActive:boolean; role:string} | null, purpose:EmailOtpPurpose) {
  return !!user?.isActive && (purpose===SIGNUP ? !user.emailVerified : user.emailVerified && user.role==="USER");
}
const accountFields={id:true,emailVerified:true,role:true,isActive:true} as const;

async function prepareOtp(userId:string,email:string,purpose:EmailOtpPurpose) {
  configured();
  const otp=generateEmailOtp();
  const row=await prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const user=await tx.user.findUnique({where:{id:userId},select:accountFields});
    if(!eligible(user,purpose))return null;
    const now=new Date();
    const recent=await tx.emailOtp.count({where:{userId,purpose,lastSentAt:{gt:new Date(now.getTime()-3600000)}}});
    if(recent>=MAX_SENDS_PER_HOUR)throw new AppError(429,"Too many verification emails. Try again later.");
    const latest=await tx.emailOtp.findFirst({where:{userId,purpose},orderBy:{createdAt:"desc"}});
    if(latest && now.getTime()-latest.lastSentAt.getTime()<env.SIGNUP_OTP_RESEND_COOLDOWN_SECONDS*1000)
      throw new AppError(429,"Please wait before requesting another verification email");
    await tx.emailOtp.updateMany({where:{userId,purpose,consumedAt:null},data:{consumedAt:now}});
    return tx.emailOtp.create({data:{userId,email,purpose,otpHash:hashEmailOtp(email,otp,purpose),
      expiresAt:new Date(now.getTime()+env.SIGNUP_OTP_TTL_MINUTES*60000),lastSentAt:now},select:{id:true}});
  },{isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted});
  if(!row)return;
  try{await sendOtpEmail(email,otp,purpose);}
  catch(error){
    await prisma.emailOtp.updateMany({where:{id:row.id,consumedAt:null},data:{consumedAt:new Date()}});
    throw error instanceof AppError?error:new AppError(502,"Unable to send the verification email");
  }
}

export function issueSignupOtp(userId:string,email:string) {return prepareOtp(userId,email,SIGNUP);}
async function requestOtp(emailInput:string,purpose:EmailOtpPurpose) {
  configured();
  const email=emailInput.trim().toLowerCase();
  const user=await prisma.user.findUnique({where:{email},select:accountFields});
  if(!eligible(user,purpose))return;
  try {await prepareOtp(user!.id,email,purpose);}
  catch(error){
    // Use the same outward response for unknown, ineligible, throttled and undeliverable accounts.
    if(error instanceof AppError && [429,502].includes(error.statusCode))return;
    throw error;
  }
}
export function resendSignupOtp(email:string){return requestOtp(email,SIGNUP);}
export function requestLoginOtp(email:string){return requestOtp(email,LOGIN);}

const invalid=()=>new AppError(400,"Invalid or expired verification code");
async function verifyOtp(emailInput:string,otp:string,purpose:EmailOtpPurpose){
  configured();
  const email=emailInput.trim().toLowerCase();
  const account=await prisma.user.findUnique({where:{email},select:{id:true}});
  if(!account)throw invalid();
  const result=await prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${account.id} FOR UPDATE`;
    const user=await tx.user.findUnique({where:{id:account.id,email},select:accountFields});
    if(!eligible(user,purpose))return null;
    const record=await tx.emailOtp.findFirst({where:{userId:account.id,email,purpose,consumedAt:null},orderBy:{createdAt:"desc"}});
    const now=new Date();
    if(!record||record.expiresAt<=now||record.attempts>=MAX_ATTEMPTS)return null;
    if(!safeEqualHex(record.otpHash,hashEmailOtp(email,otp,purpose))){
      await tx.emailOtp.update({where:{id:record.id},data:{attempts:{increment:1}}});
      return null;
    }
    await tx.emailOtp.updateMany({where:{userId:account.id,purpose,consumedAt:null},data:{consumedAt:now}});
    if(purpose===SIGNUP)await tx.user.update({where:{id:account.id},data:{emailVerified:true}});
    return {userId:account.id,role:user!.role};
  });
  if(!result)throw invalid();
  return result;
}
export function verifySignupOtp(email:string,otp:string){return verifyOtp(email,otp,SIGNUP);}
export function verifyLoginOtp(email:string,otp:string){return verifyOtp(email,otp,LOGIN);}
