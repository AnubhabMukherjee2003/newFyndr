import { Router } from "express";
import * as c from "./auth.controller";
import rateLimit from "express-rate-limit";

const router = Router();
router.post("/register", rateLimit({ windowMs: 60 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false }), c.register);
router.post("/verify-email-otp", rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }), c.verifyEmailOtp);
router.post("/resend-email-otp", rateLimit({ windowMs: 60 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false }), c.resendEmailOtp);
router.post("/request-login-otp", rateLimit({windowMs:60*60_000,limit:10,standardHeaders:true,legacyHeaders:false}),c.requestLoginOtp);
router.post("/verify-login-otp", rateLimit({windowMs:15*60_000,limit:20,standardHeaders:true,legacyHeaders:false}),c.verifyLoginOtp);
router.post("/login",    c.login);
router.post("/refresh",  c.refresh);

export default router;
