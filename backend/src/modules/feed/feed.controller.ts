import {prisma} from "../../lib/prisma";
import { NextFunction, Request, Response } from "express";
import {experienceFilter} from "./experience";
import {linkedPhoto} from "../community/photo";
import * as feedService from "./feed.service";

export async function getFeed(req: Request, res: Response, next: NextFunction) {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20) || 20));
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;
    const policy = await prisma.discoveryPolicy.findUniqueOrThrow({where:{id:1}});
    const experience = experienceFilter(req.query.experienceBands, req.query.minExperience, policy.minExperience);
    const page = await feedService.getFeed(req.user!.userId, cursor, limit, experience);
    for (const {candidate} of page.items) {
      candidate.profilePhotoUrl = linkedPhoto(candidate.id, candidate.profilePhotoUrl);
    }
    res.json(page);
  } catch (e) { next(e); }
}
