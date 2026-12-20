import { Request, Response, NextFunction } from "express";
import * as interactionsService from "./interactions.service";
import {emitMatchChanged} from "./matchAllowance";

export async function like(req: Request, res: Response, next: NextFunction) {
  try {
    const target = req.params.targetId as string;
    const result = await interactionsService.like(req.user!.userId, target);
    if (result.counted) {
      if(result.matched)emitMatchChanged(req.app,req.user!.userId,target,req.user!.userId);
      else req.app.emit("notice:changed",target);
    }
    res.json(result);
  } catch (e) { next(e); }
}

export async function pass(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await interactionsService.pass(req.user!.userId, req.params.targetId as string);
    res.json(result);
  } catch (e) { next(e); }
}

export async function getMatches(req: Request, res: Response, next: NextFunction) {
  try {
    const matches = await interactionsService.getMatches(req.user!.userId);
    res.json(matches);
  } catch (e) { next(e); }
}
