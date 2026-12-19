import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(public statusCode: number, message: string, public code?: string) {
    super(message);
  }
}

export function errorHandler(
  err: Error | ZodError,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof ZodError) {
    res.status(400).json({ error: "Invalid request payload", details: err.issues });
    return;
  }
  const status = err instanceof AppError ? err.statusCode : 500;
  res.status(status).json({ error: err.message, ...(err instanceof AppError && err.code ? {code:err.code} : {}) });
}
