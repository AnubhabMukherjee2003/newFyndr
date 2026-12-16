import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "./errorHandler";

export interface JwtPayload {
  userId: string;
  role:   "USER" | "ADMIN";
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer "))
    return next(new AppError(401, "No token provided"));

  try {
    const token   = header.split(" ")[1];
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
    if (typeof payload.userId !== "string" || !["ADMIN", "USER"].includes(payload.role)) throw Error("Invalid account token");
    req.user = payload;
  } catch {
    return next(new AppError(401, "Invalid or expired token"));
  }
  try {
    const account = await prisma.user.findUnique({where: {id: req.user.userId}, select: {isActive: true}});
    if (!account?.isActive) return next(new AppError(401, "Account unavailable"));
    next();
  } catch (e) {next(e);}
}
