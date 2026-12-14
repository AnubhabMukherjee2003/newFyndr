import { Router } from "express";
import { adminOnly } from "../../middleware/adminOnly";
import { authenticate } from "../../middleware/auth";
import * as c from "./roles.controller";

const router = Router();

// Allow any authenticated user to view the list of roles so they can choose a profile
router.get("/", authenticate, c.listRoles);

// Admin-only routes
router.use(authenticate, adminOnly);
router.post  ("/",         c.createRole);
router.get   ("/hints",    c.getHints);
router.get   ("/:id",      c.getRole);
router.patch ("/:id",      c.updateRole);
router.delete("/:id",      c.deleteRole);
router.put   ("/:id/assigned-roles", c.replaceAssignedRoles);
router.post  ("/:id/requirements", c.addRequirement);
router.patch ("/role-modules/:roleModuleId", c.updateRoleModule);
router.delete("/role-modules/:roleModuleId", c.deleteRoleModule);
router.get   ("/:id/propagation-preview", c.getHints);

export const publicRoleRoutes = Router();
publicRoleRoutes.get("/", c.listRoles);
publicRoleRoutes.get("/:id/onboarding-schema", c.getOnboardingSchema);

export default router;
