import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import * as rolesService from "./roles.service";

const createRoleSchema = z.object({
  id: z.string().optional(),
  roleName: z.string().min(1),
  description: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  profileTemplate: z.record(z.string(), z.any()).optional(),
});

const updateRoleSchema = createRoleSchema.partial();

const assignedRolesSchema = z.object({ targetRoleIds: z.array(z.string()).default([]) });

const requirementSchema = z.object({
  moduleId: z.string().min(1),
  targetRoleId: z.string().min(1),
  requirementQuestion: z.string().min(1),
  matchStrategy: z.enum(["NONE", "EXACT_MATCH", "SET_OVERLAP", "BOOLEAN_EQUAL", "NUMERIC_MIN", "RANGE_OVERLAP"]).nullable().optional(),
  weight: z.number().min(0).optional(),
});

const roleModuleSchema = z.object({
  requirementQuestion: z.string().min(1).optional(),
  matchStrategy: z.enum(["NONE", "EXACT_MATCH", "SET_OVERLAP", "BOOLEAN_EQUAL", "NUMERIC_MIN", "RANGE_OVERLAP"]).nullable().optional(),
  weight: z.number().min(0).optional(),
});

export async function createRole(req: Request, res: Response, next: NextFunction) {
  try { res.status(201).json(await rolesService.createRole(createRoleSchema.parse(req.body))); }
  catch (e) { next(e); }
}

export async function listRoles(req: Request, res: Response, next: NextFunction) {
  try { res.json(await rolesService.listRoles(req.query.includeInactive === "true")); }
  catch (e) { next(e); }
}

export async function getRole(req: Request, res: Response, next: NextFunction) {
  try { res.json(await rolesService.getRole(req.params.id as string)); }
  catch (e) { next(e); }
}

export async function updateRole(req: Request, res: Response, next: NextFunction) {
  try { res.json(await rolesService.updateRole(req.params.id as string, updateRoleSchema.parse(req.body))); }
  catch (e) { next(e); }
}

export async function replaceAssignedRoles(req: Request, res: Response, next: NextFunction) {
  try {
    const { targetRoleIds } = assignedRolesSchema.parse(req.body);
    res.json(await rolesService.replaceAssignedRoles(req.params.id as string, targetRoleIds));
  } catch (e) { next(e); }
}

export async function addRequirement(req: Request, res: Response, next: NextFunction) {
  try { res.status(201).json(await rolesService.addRequirement(req.params.id as string, requirementSchema.parse(req.body))); }
  catch (e) { next(e); }
}

export async function updateRoleModule(req: Request, res: Response, next: NextFunction) {
  try { res.json(await rolesService.updateRoleModule(req.params.roleModuleId as string, roleModuleSchema.parse(req.body))); }
  catch (e) { next(e); }
}

export async function deleteRoleModule(req: Request, res: Response, next: NextFunction) {
  try { res.json(await rolesService.deleteRoleModule(req.params.roleModuleId as string)); }
  catch (e) { next(e); }
}

export async function deleteRole(req: Request, res: Response, next: NextFunction) {
  try { await rolesService.deleteRole(req.params.id as string); res.json({ deleted: req.params.id }); }
  catch (e) { next(e); }
}

export async function getHints(req: Request, res: Response, next: NextFunction) {
  try { res.json(await rolesService.getPropagationHints(req.params.id as string)); }
  catch (e) { next(e); }
}

export async function getOnboardingSchema(req: Request, res: Response, next: NextFunction) {
  try { res.json(await rolesService.getOnboardingSchema(req.params.id as string)); }
  catch (e) { next(e); }
}
