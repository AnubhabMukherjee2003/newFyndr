import { MatchStrategy, Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { validateModuleContract } from "../modules/moduleValidation";

export interface CreateRoleInput {
  id?: string;
  roleName: string;
  description?: string | null;
  isActive?: boolean;
  profileTemplate?: object;
}

export async function createRole(data: CreateRoleInput) {
  const roleName = data.roleName.trim();
  if (!roleName) throw new AppError(400, "roleName is required");
  const existing = await prisma.roleSchema.findUnique({ where: { roleName } });
  if (existing) throw new AppError(409, "Role name already exists");

  return prisma.roleSchema.create({
    data: {
      ...(data.id && { id: data.id }),
      roleName,
      description: data.description ?? null,
      isActive: data.isActive ?? true,
      profileTemplate: (data.profileTemplate ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export async function listRoles(includeInactive = false) {
  return prisma.roleSchema.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function getRole(id: string) {
  const role = await prisma.roleSchema.findUnique({
    where: { id },
    include: {
      assignedRoleLinks: { include: { targetRole: true } },
      roleModules: { include: { module: true } },
      targetedRequirements: { where: { direction: 'REQUIRE' }, select: { moduleId: true, roleSchema: { select: { id: true, roleName: true } } } },
    },
  });
  if (!role) throw new AppError(404, "Role not found");
  return role;
}

export async function updateRole(id: string, data: Partial<CreateRoleInput>) {
  await getRole(id);
  if (data.roleName) {
    const normalized = data.roleName.trim();
    if (!normalized) throw new AppError(400, "roleName is required");
    const duplicate = await prisma.roleSchema.findFirst({ where: { roleName: normalized, id: { not: id } } });
    if (duplicate) throw new AppError(409, "Role name already exists");
  }
  return prisma.roleSchema.update({
    where: { id },
    data: {
      ...(data.roleName !== undefined && { roleName: data.roleName.trim() }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.profileTemplate !== undefined && { profileTemplate: data.profileTemplate as Prisma.InputJsonValue }),
    },
  });
}

export async function replaceAssignedRoles(sourceRoleId: string, targetRoleIds: string[]) {
  await getRole(sourceRoleId);
  const uniqueIds = [...new Set(targetRoleIds)];
  if (uniqueIds.includes(sourceRoleId)) throw new AppError(400, "A role cannot assign itself");

  const targets = await prisma.roleSchema.findMany({ where: { id: { in: uniqueIds }, isActive: true } });
  if (targets.length !== uniqueIds.length) throw new AppError(400, "One or more target roles do not exist or are inactive");

  const removedRequirements = await prisma.roleModule.findMany({
    where: {
      roleSchemaId: sourceRoleId,
      direction: "REQUIRE",
      targetRoleId: { notIn: uniqueIds },
    },
  });
  if (removedRequirements.length > 0) {
    throw new AppError(400, "Cannot remove assigned roles that still have REQUIRE configurations");
  }

  await prisma.$transaction([
    prisma.roleAssignment.deleteMany({ where: { sourceRoleId } }),
    prisma.roleAssignment.createMany({
      data: uniqueIds.map((targetRoleId) => ({ sourceRoleId, targetRoleId })),
      skipDuplicates: true,
    }),
  ]);
  return getRole(sourceRoleId);
}

export async function addRequirement(sourceRoleId: string, input: {
  moduleId: string;
  targetRoleId: string;
  requirementQuestion: string;
  matchStrategy?: MatchStrategy | null;
  weight?: number;
}) {
  const source = await prisma.roleSchema.findUnique({ where: { id: sourceRoleId } });
  if (!source) throw new AppError(404, "Source role not found");

  const assignment = await prisma.roleAssignment.findUnique({
    where: { sourceRoleId_targetRoleId: { sourceRoleId, targetRoleId: input.targetRoleId } },
  });
  if (!assignment) throw new AppError(400, "Target role is not assigned to the source role");

  const module = await prisma.module.findUnique({ where: { id: input.moduleId } });
  if (!module || !module.isActive) throw new AppError(400, "Module not found or inactive");

  const effectiveStrategy = input.matchStrategy ?? module.defaultMatchStrategy;
  validateModuleContract({
    inputType: module.inputType,
    valueType: module.valueType,
    options: module.options,
    defaultMatchStrategy: effectiveStrategy,
  });

  if (input.requirementQuestion.trim().length === 0) throw new AppError(400, "requirementQuestion is required");
  const weight = input.weight ?? 1;
  if (!Number.isFinite(weight) || weight < 0) throw new AppError(400, "weight must be a non-negative number");

  return prisma.$transaction(async (tx) => {
    const requireRow = await tx.roleModule.upsert({
      where: {
        roleSchemaId_moduleId_direction_targetRoleId: {
          roleSchemaId: sourceRoleId,
          moduleId: module.id,
          direction: "REQUIRE",
          targetRoleId: input.targetRoleId,
        },
      },
      create: {
        roleSchemaId: sourceRoleId,
        moduleId: module.id,
        direction: "REQUIRE",
        requirementQuestion: input.requirementQuestion.trim(),
        targetRoleId: input.targetRoleId,
        matchStrategy: input.matchStrategy ?? null,
        weight,
        moduleVersion: module.version,
      },
      update: {
        requirementQuestion: input.requirementQuestion.trim(),
        matchStrategy: input.matchStrategy ?? null,
        weight,
        moduleVersion: module.version,
      },
    });

    const providerKey = `${input.targetRoleId}:${module.id}`;
    await tx.roleModule.upsert({
      where: { providerKey },
      create: {
        roleSchemaId: input.targetRoleId,
        moduleId: module.id,
        direction: "PROVIDE",
        providerKey,
        moduleVersion: module.version,
      },
      update: { moduleVersion: module.version },
    });

    return requireRow;
  });
}

export async function updateRoleModule(id: string, data: { requirementQuestion?: string; matchStrategy?: MatchStrategy | null; weight?: number }) {
  const roleModule = await prisma.roleModule.findUnique({ where: { id } });
  if (!roleModule) throw new AppError(404, "Role module not found");
  if (roleModule.direction !== "REQUIRE") throw new AppError(400, "Only REQUIRE configurations can be updated here");

  if (data.weight !== undefined && (!Number.isFinite(data.weight) || data.weight < 0)) {
    throw new AppError(400, "weight must be a non-negative number");
  }

  if (data.matchStrategy !== undefined) {
    const module = await prisma.module.findUnique({ where: { id: roleModule.moduleId } });
    if (!module) throw new AppError(404, "Module not found");
    validateModuleContract({
      inputType: module.inputType,
      valueType: module.valueType,
      options: module.options,
      defaultMatchStrategy: data.matchStrategy ?? module.defaultMatchStrategy,
    });
  }

  return prisma.roleModule.update({
    where: { id },
    data: {
      ...(data.requirementQuestion !== undefined && { requirementQuestion: data.requirementQuestion }),
      ...(data.matchStrategy !== undefined && { matchStrategy: data.matchStrategy }),
      ...(data.weight !== undefined && { weight: data.weight }),
    },
  });
}

export async function deleteRoleModule(id: string) {
  const roleModule = await prisma.roleModule.findUnique({ where: { id }, include: { answers: true } });
  if (!roleModule) throw new AppError(404, "Role module not found");
  if (roleModule.answers.length > 0) throw new AppError(400, "Cannot remove a role module while answers exist");

  if (roleModule.direction === "PROVIDE") {
    throw new AppError(400, "Shared PROVIDE configurations are removed only after their REQUIRE references are removed");
  }

  await prisma.roleModule.delete({ where: { id } });

  if (roleModule.targetRoleId) {
    const providerKey = `${roleModule.targetRoleId}:${roleModule.moduleId}`;
    const remaining = await prisma.roleModule.count({
      where: { moduleId: roleModule.moduleId, direction: "REQUIRE", targetRoleId: roleModule.targetRoleId },
    });
    if (remaining === 0) {
      const provider = await prisma.roleModule.findFirst({
        where: { providerKey, direction: "PROVIDE" },
        include: { answers: { select: { id: true } } },
      });
      if (provider && provider.answers.length === 0) {
        await prisma.roleModule.delete({ where: { id: provider.id } });
      }
    }
  }
  return { deleted: id };
}

export async function deleteRole(id: string) {
  await getRole(id);
  const usersOnRole = await prisma.user.count({ where: { roleSchemaId: id } });
  if (usersOnRole > 0) throw new AppError(400, `Cannot delete role — ${usersOnRole} user(s) still assigned`);

  const remainingRequirements = await prisma.roleModule.count({
    where: { OR: [{ roleSchemaId: id }, { targetRoleId: id }] },
  });
  if (remainingRequirements > 0) throw new AppError(400, "Cannot delete role with module configurations");
  return prisma.roleSchema.delete({ where: { id } });
}

export async function getPropagationHints(roleId: string) {
  const role = await getRole(roleId);
  const missing = await prisma.roleAssignment.findMany({
    where: { sourceRoleId: roleId },
    include: { targetRole: { include: { roleModules: { where: { direction: "PROVIDE" }, include: { module: true } } } } },
  });
  return { roleId: role.id, assignedTargets: missing.map((link) => ({
    targetRoleId: link.targetRoleId,
    targetRoleName: link.targetRole.roleName,
    provideModules: link.targetRole.roleModules.map((row) => row.module.key),
  })) };
}

export async function getOnboardingSchema(roleId: string) {
  const role = await prisma.roleSchema.findUnique({
    where: { id: roleId, isActive: true },
    include: { roleModules: { include: { module: true } } },
  });
  if (!role) throw new AppError(404, "Active role not found");
  return role;
}
