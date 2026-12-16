import { Router } from "express";
import { authenticate } from "../../middleware/auth";
import {superLike, rewind} from "./interactions.service";
import * as c from "./interactions.controller";

const router = Router();
router.use(authenticate);

router.post("/rewind", async (req,res) => {res.json(await rewind(req.user!.userId));});
router.post("/super-like/:targetId", async (req,res) => {res.json(await superLike(req.user!.userId,req.params.targetId));});
router.post("/like/:targetId",  c.like);
router.post("/pass/:targetId",  c.pass);
router.get ("/matches",         c.getMatches);

export default router;
