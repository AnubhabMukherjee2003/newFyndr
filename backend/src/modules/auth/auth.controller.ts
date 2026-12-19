import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import * as authService from "./auth.service";

const registerSchema = z.object({
  name:     z.string().min(1, "Name is required"),
  email:    z.string().email("Invalid email format"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const loginSchema = z.object({
  email:    z.string().email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
});

const emailSchema = z.object({ email: z.string().email().transform((email) => email.trim().toLowerCase()) });
const verifyEmailOtpSchema = z.object({
  email: z.string().email().transform((email) => email.trim().toLowerCase()),
  otp: z.string().regex(/^\d{6}$/),
});

function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie("refreshToken", refreshToken, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production" });
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, email, password } = registerSchema.parse(req.body);
    const result = await authService.register(name, email, password);
    res.status(202).json(result);
  } catch (e) { next(e); }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const tokens = await authService.login(email, password);
    setRefreshCookie(res, tokens.refreshToken);
    res.json({ accessToken: tokens.accessToken });
  } catch (e) { next(e); }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    // Prefer an explicit refresh token body over a valid refresh cookie, matching refresh API contract.
    const token = typeof req.body?.refreshToken === "string" && req.body.refreshToken.trim()
      ? req.body.refreshToken
      : req.cookies?.refreshToken;
      
    if (!token) {
      res.status(400).json({ error: "Refresh token is required" });
      return;
    }
    const tokens = await authService.refresh(token);
    setRefreshCookie(res, tokens.refreshToken);
    res.json({ accessToken: tokens.accessToken });
  } catch (e) { next(e); }
}

export async function verifyEmailOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, otp } = verifyEmailOtpSchema.parse(req.body);
    const tokens = await authService.verifySignupOtp(email, otp);
    setRefreshCookie(res, tokens.refreshToken);
    res.json({ accessToken: tokens.accessToken });
  } catch (error) { next(error); }
}

export async function resendEmailOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = emailSchema.parse(req.body);
    await authService.resendSignupOtp(email);
    res.status(202).json({ message: "If this address can receive a verification code, one has been sent." });
  } catch (error) { next(error); }
}

export async function requestLoginOtp(req:Request,res:Response,next:NextFunction){
  try{
    const {email}=emailSchema.parse(req.body);
    await authService.requestEmailLoginOtp(email);
    res.status(202).json({message:"If this address can receive a sign-in code, one has been sent."});
  }catch(error){next(error);}
}
export async function verifyLoginOtp(req:Request,res:Response,next:NextFunction){
  try{
    const {email,otp}=verifyEmailOtpSchema.parse(req.body);
    const tokens=await authService.verifyEmailLoginOtp(email,otp);
    setRefreshCookie(res,tokens.refreshToken);
    res.json({accessToken:tokens.accessToken});
  }catch(error){next(error);}
}
