import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import * as usersService from "./users.service";

const updateMeSchema = z.object({
  name:        z.string().min(1).optional(),
  profileData: z.record(z.string(), z.unknown()).superRefine((fields, ctx) => {
    for (const [key, value] of Object.entries(fields)) {
      const field = key.toLowerCase().replace(/[\s_-]+/g, "");
      if (field === "startupname" && (typeof value !== "string" || !/[\p{L}\p{Nd}]/u.test(value))) {
        ctx.addIssue({ code: "custom", path: [key], message: "Include at least one letter or digit in the startup name." });
      }
      if (field === "teamsize" && (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)) {
        ctx.addIssue({ code: "custom", path: [key], message: "Enter a whole number of 1 or more." });
      }
    }
  }).optional(),
});

const assignRoleSchema = z.object({ roleSchemaId: z.string().min(1) });

const legacyAnswerEntrySchema = z.object({ module_id: z.string().min(1), data: z.any() });
const legacyFillSchema = z.object({ answers: z.array(legacyAnswerEntrySchema).min(1) });

const answerSchema = z.object({
  roleModuleId: z.string().min(1),
  value: z.any(),
});
const fillAnswersSchema = z.object({ answers: z.array(answerSchema).min(1) });

const profilePhotoSchema = z.object({ profilePhotoUrl: z.string().url() });

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.getMe(req.user!.userId)); } catch (e) { next(e); }
}

export async function updateMe(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.updateMe(req.user!.userId, updateMeSchema.parse(req.body))); } catch (e) { next(e); }
}

export async function assignRole(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.assignRole(req.user!.userId, assignRoleSchema.parse(req.body).roleSchemaId)); } catch (e) { next(e); }
}

export async function fillModules(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.fillModules(req.user!.userId, legacyFillSchema.parse(req.body).answers)); } catch (e) { next(e); }
}

export async function clearModule(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.clearModule(req.user!.userId, req.params.id as string)); } catch (e) { next(e); }
}

export async function saveModuleAnswers(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.saveModuleAnswers(req.user!.userId, fillAnswersSchema.parse(req.body).answers)); } catch (e) { next(e); }
}

export async function deleteModuleAnswer(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.clearModule(req.user!.userId, req.params.roleModuleId as string)); } catch (e) { next(e); }
}

export async function getPublicProfile(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.getPublicProfile(req.params.id as string)); } catch (e) { next(e); }
}

export async function updateProfilePhoto(req: Request, res: Response, next: NextFunction) {
  try {
    const { profilePhotoUrl } = profilePhotoSchema.parse(req.body);
    res.json(await usersService.updateProfilePhoto(req.user!.userId, profilePhotoUrl));
  } catch (e) { next(e); }
}

export async function deleteProfilePhoto(req: Request, res: Response, next: NextFunction) {
  try { res.json(await usersService.deleteProfilePhoto(req.user!.userId)); } catch (e) { next(e); }
}
