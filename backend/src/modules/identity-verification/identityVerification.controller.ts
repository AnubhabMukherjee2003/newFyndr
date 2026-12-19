import { NextFunction, Request, Response } from "express";
import * as service from "./identityVerification.service";

export async function start(req: Request, res: Response, next: NextFunction) {
  try { res.status(201).json(await service.start(req.user!.userId)); } catch (error) { next(error); }
}

export async function refreshStatus(req: Request, res: Response, next: NextFunction) {
  try { res.json(await service.refreshStatus(req.user!.userId)); } catch (error) { next(error); }
}

export async function getStatus(req: Request, res: Response, next: NextFunction) {
  try { res.json(await service.getStoredStatus(req.user!.userId)); } catch (error) { next(error); }
}
