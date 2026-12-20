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

async function lockUserRole(tx:Prisma.TransactionClient,userId:string) {
  const [user] = await tx.$queryRaw<{roleSchemaId:string|null}[]>
    `SELECT "roleSchemaId" FROM "User" WHERE id = ${userId} FOR UPDATE`;
  return user;
}

export async function assignRole(userId: string, roleSchemaId: string) {
  const change = await prisma.$transaction(async (tx) => {
    // Swipes lock both participants, so role changes cannot race a mutual match.
    const current = await lockUserRole(tx,userId);
    if (!current) throw new AppError(404, "User not found");
    const role = await tx.roleSchema.findUnique({ where: { id: roleSchemaId, isActive: true } });
    if (!role) throw new AppError(404, "Active role not found");
    if (current.roleSchemaId === roleSchemaId) return {changed:false, peers:[] as string[]};

    const involvingMember = {OR:[{senderId:userId},{receiverId:userId}]};
    const interactions = await tx.interaction.findMany({
      where: involvingMember, select:{senderId:true,receiverId:true,type:true},
    });
    const unmatched = interactions.filter(row => row.type === "LIKE" || row.type === "PASS");
    if (unmatched.length) {
      await tx.interaction.deleteMany({
        where: {...involvingMember,type:{in:["LIKE","PASS"]}},
      });
      // Keep consumption history (daily limits count all SwipeEvents), but
      // a removed interaction has no valid swipe to rewind.
      await tx.swipeEvent.updateMany({
        where:{undone:false,OR:unmatched.map(row=>({userId:row.senderId,targetId:row.receiverId}))},
        data:{undone:true},
      });
      const likes = unmatched.filter(row=>row.type==="LIKE");
      if (likes.length) await tx.notice.deleteMany({
        where:{kind:{in:["like","super_like"]},OR:likes.map(row=>({userId:row.receiverId,actorId:row.senderId}))},
      });
    }
    await tx.userModuleAnswer.deleteMany({ where: { userId } });
    await tx.user.update({
      where: { id: userId },
      data: { roleSchemaId, profileData: {} },
    });
    return {changed:true,peers:[...new Set(interactions.map(row=>row.senderId===userId?row.receiverId:row.senderId))]};
  });
  return {profile:await getMe(userId),...change};
}

export async function fillModules(userId: string, answers: { module_id: string; data: unknown }[]) {
  await prisma.$transaction(async tx => {
    const user = await lockUserRole(tx,userId);
    if (!user) throw new AppError(404, "User not found");
    if (!user.roleSchemaId) throw new AppError(400, "No role assigned yet");

    const roleModules = await tx.roleModule.findMany({
      where: { roleSchemaId: user.roleSchemaId },
      include: { module: true },
    });
    for (const answer of answers) {
      const roleModule = roleModules.find(row => row.module.key === answer.module_id);
      if (!roleModule) throw new AppError(400, `Module "${answer.module_id}" does not belong to your role`);
      validateAnswer(roleModule.module.valueType, roleModule.module.options, answer.data);
      const value = answer.data as Prisma.InputJsonValue;
      await tx.userModuleAnswer.upsert({
        where: { userId_roleModuleId: { userId, roleModuleId: roleModule.id } },
        create: { userId, roleModuleId: roleModule.id, value },
        update: { value },
      });
    }
  });
  return getMe(userId);
}

export async function saveModuleAnswers(userId: string, answers: { roleModuleId: string; value: unknown }[]) {
  const ids = [...new Set(answers.map(answer => answer.roleModuleId))];
  if (ids.length !== answers.length) throw new AppError(400, "Duplicate roleModuleId entries are not allowed");
  await prisma.$transaction(async tx => {
    const user = await lockUserRole(tx,userId);
    if (!user?.roleSchemaId) throw new AppError(400, "No role assigned yet");
    const roleModules = await tx.roleModule.findMany({
      where: { id: { in: ids }, roleSchemaId: user.roleSchemaId },
      include: { module: true },
    });
    if (roleModules.length !== ids.length) throw new AppError(400, "One or more module answers do not belong to your role");
    for (const answer of answers) {
      const roleModule = roleModules.find(row => row.id === answer.roleModuleId)!;
      validateAnswer(roleModule.module.valueType, roleModule.module.options, answer.value);
      const value = answer.value as Prisma.InputJsonValue;
      await tx.userModuleAnswer.upsert({
        where: { userId_roleModuleId: { userId, roleModuleId: roleModule.id } },
        create: { userId, roleModuleId: roleModule.id, value },
        update: { value },
      });
    }
  });
  return getMe(userId);
}

export async function clearModule(userId: string, moduleId: string) {
  await prisma.$transaction(async tx => {
    const user = await lockUserRole(tx,userId);
    if (!user?.roleSchemaId) throw new AppError(400, "No role assigned yet");
    const roleModule = await tx.roleModule.findFirst({
      where: { roleSchemaId: user.roleSchemaId, OR: [{ id: moduleId }, { module: { key: moduleId } }] },
    });
    if (!roleModule) throw new AppError(404, "Role module not found");
    await tx.userModuleAnswer.deleteMany({ where: { userId, roleModuleId: roleModule.id } });
  });
  return getMe(userId);
}

export async function matchedPeerIds(userId:string) {
  const matches = await prisma.interaction.findMany({where:{senderId:userId,type:"MATCH"},select:{receiverId:true}});
  return matches.map(match=>match.receiverId);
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
