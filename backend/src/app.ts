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

const app = express();
app.use(cors({
  origin: (origin, callback) => {
    callback(null, true);
  },
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api/auth",         authRoutes);
app.use("/api/users",        usersRoutes);
app.use("/api/roles",        publicRoleRoutes);
app.use("/api/admin/roles",  rolesRoutes);
app.use("/api/modules",      moduleRoutes);
app.use("/api/admin/modules", adminModuleRoutes);
app.use("/api/feed",         feedRoutes);
app.use("/api/interactions", interactionsRoutes);

app.use(errorHandler);

if (process.env.NODE_ENV !== "test") {
  app.listen(env.PORT, () =>
    console.log(`Server running on port ${env.PORT}`)
  );
}

export default app;
