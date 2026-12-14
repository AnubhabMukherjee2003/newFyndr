import { Router } from "express";
import { adminOnly } from "../../middleware/adminOnly";
import { authenticate } from "../../middleware/auth";
import * as controller from "./modules.controller";

const router = Router();

router.get("/", authenticate, controller.listActive);

export const adminModuleRoutes = Router();
adminModuleRoutes.use(authenticate, adminOnly);
adminModuleRoutes.post("/", controller.create);
adminModuleRoutes.get("/", controller.list);
adminModuleRoutes.get("/:id", controller.get);
adminModuleRoutes.patch("/:id", controller.update);
adminModuleRoutes.delete("/:id", controller.deactivate);

export default router;
