import { Router } from "express";
import { authenticate } from "../../middleware/auth";
import * as c from "./users.controller";

const router = Router();
router.use(authenticate);

router.get   ("/me",                       c.getMe);
router.patch ("/me",                       c.updateMe);
router.post  ("/me/role",                  c.assignRole);
router.post  ("/me/modules",               c.fillModules);
router.delete("/me/modules/:id",           c.clearModule);
router.put   ("/me/module-answers",        c.saveModuleAnswers);
router.delete("/me/module-answers/:roleModuleId", c.deleteModuleAnswer);
router.get   ("/:id/public-profile",       c.getPublicProfile);
router.post  ("/me/profile-photo",          c.updateProfilePhoto);
router.delete("/me/profile-photo",          c.deleteProfilePhoto);

export default router;
