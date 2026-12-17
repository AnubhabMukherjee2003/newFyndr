import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "./errorHandler";

export interface JwtPayload {
  userId: string;
  role:   "USER" | "ADMIN";
  exp: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export async function activeSession(token: string): Promise<JwtPayload> {
  let payload: JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {algorithms: ["HS256"]}) as JwtPayload;
    if (typeof payload.userId !== "string" || !["ADMIN", "USER"].includes(payload.role) ||
        !Number.isFinite(payload.exp)) throw Error("Invalid account token");
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
  const account = await prisma.user.findUnique({where: {id: payload.userId}, select: {isActive: true}});
  if (!account?.isActive) throw new AppError(401, "Account unavailable");
  return payload;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(new AppError(401, "No token provided"));
  try {
    req.user = await activeSession(header.slice(7));
    next();
  } catch (error) {next(error);}
}
