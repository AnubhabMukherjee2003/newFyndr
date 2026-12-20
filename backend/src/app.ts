import {catalog,catalogAdmin} from "./modules/admin/catalog";
import {payments,paymentWebhook} from "./modules/payments/payments.routes";
import {members} from "./modules/admin/members";
import {cmsPages,publicFaqs,adminCmsPages,adminFaqs} from "./modules/content/content.routes";
import community from "./modules/community/community.routes";
import {pushConfigured} from "./modules/community/push";
import media from "./modules/community/media.routes";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./modules/auth/auth.routes";
import feedRoutes from "./modules/feed/feed.routes";
import interactionsRoutes from "./modules/interactions/interactions.routes";
import moduleRoutes, { adminModuleRoutes } from "./modules/modules/modules.routes";
import rolesRoutes, { publicRoleRoutes } from "./modules/roles/roles.routes";
import usersRoutes from "./modules/users/users.routes";
import identityVerificationRoutes from "./modules/identity-verification/identityVerification.routes";

const app = express();

const allowedOrigins = env.CORS_ORIGIN
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin not allowed by CORS"));
  },
  credentials: true,
}));
app.post("/api/catalog/payments/webhook",express.raw({type:"application/json",limit:"256kb"}),paymentWebhook);
// Formatted CMS documents include both plain text and a structured representation.
app.use(["/api/admin/cms/pages", "/api/admin/faqs"], express.json({limit:"512kb"}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api/admin/operations", members);
app.use("/api/cms/pages",cmsPages);
app.use("/api/faqs",publicFaqs);
app.use("/api/admin/cms/pages",adminCmsPages);
app.use("/api/admin/faqs",adminFaqs);
app.use("/api/admin/catalog", catalogAdmin);
app.use("/api/catalog/payments",payments);
app.use("/api/catalog", catalog);
app.use("/api/community",community);
app.use("/api/media",media);
app.use("/api/auth",         authRoutes);
app.use("/api/users",        usersRoutes);
app.use("/api/identity-verification", identityVerificationRoutes);
app.use("/api/roles",        publicRoleRoutes);
app.use("/api/admin/roles",  rolesRoutes);
app.use("/api/modules",      moduleRoutes);
app.use("/api/admin/modules", adminModuleRoutes);
app.use("/api/feed",         feedRoutes);
app.use("/api/interactions", interactionsRoutes);
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", features: {community: true, pushNotifications: true, pushDelivery: pushConfigured} });
});
app.use(errorHandler);

export { app };
export default app;
