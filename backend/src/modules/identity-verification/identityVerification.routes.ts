import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {returnToMatch} from "./identityVerification.callback";
import { authenticate } from "../../middleware/auth";
import * as controller from "./identityVerification.controller";

const router = Router();
const limiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: true, legacyHeaders: false });
router.get("/callback", returnToMatch);
router.use(authenticate, limiter);
router.post("/start", controller.start);
router.post("/status", controller.refreshStatus);
router.get("/status", controller.getStatus);

export default router;
