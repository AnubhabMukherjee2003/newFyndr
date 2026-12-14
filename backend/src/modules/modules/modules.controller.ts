import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import * as service from "./modules.service";

const enumSchemas = {
  inputType: z.enum(["TEXT", "TEXTAREA", "SINGLE_SELECT", "MULTI_SELECT", "NUMBER", "RANGE", "BOOLEAN"]),
  valueType: z.enum(["STRING", "STRING_ARRAY", "NUMBER", "BOOLEAN", "NUMBER_RANGE"]),
  strategy: z.enum(["NONE", "EXACT_MATCH", "SET_OVERLAP", "BOOLEAN_EQUAL", "NUMERIC_MIN", "RANGE_OVERLAP"]),
};

const moduleSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  providerQuestion: z.string().min(1),
  inputType: enumSchemas.inputType,
  valueType: enumSchemas.valueType,
  options: z.any().nullable().optional(),
  defaultMatchStrategy: enumSchemas.strategy,
  isActive: z.boolean().optional(),
});

export async function create(req: Request, res: Response, next: NextFunction) {
  try { res.status(201).json(await service.createModule(moduleSchema.parse(req.body))); }
  catch (e) { next(e); }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try { res.json(await service.listModules(req.query.includeInactive === "true")); }
  catch (e) { next(e); }
}

export async function listActive(req: Request, res: Response, next: NextFunction) {
  try { res.json(await service.listModules(false)); }
  catch (e) { next(e); }
}

export async function get(req: Request, res: Response, next: NextFunction) {
  try { res.json(await service.getModule(req.params.id as string)); }
  catch (e) { next(e); }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try { res.json(await service.updateModule(req.params.id as string, moduleSchema.partial().parse(req.body))); }
  catch (e) { next(e); }
}

export async function deactivate(req: Request, res: Response, next: NextFunction) {
  try { res.json(await service.deactivateModule(req.params.id as string)); }
  catch (e) { next(e); }
}
