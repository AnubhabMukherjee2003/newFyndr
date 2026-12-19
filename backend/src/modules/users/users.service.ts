import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { validateAnswer } from "../modules/moduleValidation";

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roleSchema: {
        include: {
          roleModules: { include: { module: true } },
          assignedRoleLinks: { include: { targetRole: true } },
        },
      },
      moduleAnswers: { include: { roleModule: { include: { module: true } } } },
    },
  });
  if (!user) throw new AppError(404, "User not found");
  return {
    id: user.id,
    name: user.name,
    role: user.role,
    emailVerified: user.emailVerified,
    identityVerificationStatus: user.identityVerificationStatus,
    identityVerifiedAt: user.identityVerifiedAt,
    isVerified: user.identityVerificationStatus === "VERIFIED",
    profilePhotoUrl: user.profilePhotoUrl,
    profileData: user.profileData,
    roleSchema: user.roleSchema,
    moduleAnswers: user.moduleAnswers,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function updateMe(userId: string, data: { name?: string; profileData?: object }) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.profileData !== undefined && { profileData: data.profileData as Prisma.InputJsonValue }),
    },
  });
  return getMe(userId);
}

export async function assignRole(userId: string, roleSchemaId: string) {
  const role = await prisma.roleSchema.findUnique({ where: { id: roleSchemaId, isActive: true } });
  if (!role) throw new AppError(404, "Active role not found");

  await prisma.$transaction(async (tx) => {
    await tx.userModuleAnswer.deleteMany({ where: { userId } });
    await tx.user.update({
      where: { id: userId },
      data: { roleSchemaId, profileData: {} },
    });
  });
  return getMe(userId);
}

export async function fillModules(userId: string, answers: { module_id: string; data: unknown }[]) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(404, "User not found");
  if (!user.roleSchemaId) throw new AppError(400, "No role assigned yet");

  const roleModules = await prisma.roleModule.findMany({
    where: { roleSchemaId: user.roleSchemaId },
    include: { module: true },
  });

  const normalized = answers.map((answer) => {
    const roleModule = roleModules.find((row) => row.module.key === answer.module_id);
    if (!roleModule) throw new AppError(400, `Module "${answer.module_id}" does not belong to your role`);
    validateAnswer(roleModule.module.valueType, roleModule.module.options, answer.data);
    return { roleModule, value: answer.data as Prisma.InputJsonValue };
  });

  await prisma.$transaction(normalized.map((answer) => prisma.userModuleAnswer.upsert({
    where: { userId_roleModuleId: { userId, roleModuleId: answer.roleModule.id } },
    create: { userId, roleModuleId: answer.roleModule.id, value: answer.value },
    update: { value: answer.value },
  })));

  return getMe(userId);
}

export async function saveModuleAnswers(userId: string, answers: { roleModuleId: string; value: unknown }[]) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.roleSchemaId) throw new AppError(400, "No role assigned yet");

  const ids = [...new Set(answers.map((answer) => answer.roleModuleId))];
  if (ids.length !== answers.length) throw new AppError(400, "Duplicate roleModuleId entries are not allowed");
  const roleModules = await prisma.roleModule.findMany({
    where: { id: { in: ids }, roleSchemaId: user.roleSchemaId },
    include: { module: true },
  });
  if (roleModules.length !== ids.length) throw new AppError(400, "One or more module answers do not belong to your role");

  const operations = answers.map((answer) => {
    const roleModule = roleModules.find((row) => row.id === answer.roleModuleId)!;
    validateAnswer(roleModule.module.valueType, roleModule.module.options, answer.value);
    const value = answer.value as Prisma.InputJsonValue;
    return prisma.userModuleAnswer.upsert({
      where: { userId_roleModuleId: { userId, roleModuleId: roleModule.id } },
      create: { userId, roleModuleId: roleModule.id, value },
      update: { value },
    });
  });

  await prisma.$transaction(operations);
  return getMe(userId);
}

export async function clearModule(userId: string, moduleId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.roleSchemaId) throw new AppError(400, "No role assigned yet");

  const roleModule = await prisma.roleModule.findFirst({
    where: { roleSchemaId: user.roleSchemaId, OR: [{ id: moduleId }, { module: { key: moduleId } }] },
  });
  if (!roleModule) throw new AppError(404, "Role module not found");

  await prisma.userModuleAnswer.deleteMany({ where: { userId, roleModuleId: roleModule.id } });
  return getMe(userId);
}

export async function getPublicProfile(targetId: string) {
  const user = await prisma.user.findUnique({
    where: { id: targetId, isActive: true },
    select: {
      id: true,
      name: true,
      profilePhotoUrl: true,
      profileData: true,
      identityVerificationStatus:true,
      roleSchema: { select: { id: true, roleName: true, description: true } },
    },
  });
  if (!user) throw new AppError(404, "User not found");
  const {identityVerificationStatus,...profile}=user;
  return {...profile,isVerified:identityVerificationStatus==="VERIFIED"};
}

export async function updateProfilePhoto(userId: string, profilePhotoUrl: string) {
  await prisma.user.update({ where: { id: userId }, data: { profilePhotoUrl } });
  return getMe(userId);
}

export async function deleteProfilePhoto(userId: string) {
  await prisma.user.update({ where: { id: userId }, data: { profilePhotoUrl: null } });
  return getMe(userId);
}
