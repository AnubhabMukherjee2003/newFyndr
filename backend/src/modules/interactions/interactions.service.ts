import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { candidateScoreSelect, scoreForViewer, viewerScoreSelect } from "../../domain/matching/profileScore";
import { resolveEffectivePlan } from "../admin/membership";
import { exceedsDailyLimit,utcDayStart } from "../admin/membership.rules";
import {finalizeMatchIfAvailable} from "./matchAllowance";
import { pushNotice } from "../community/push";

export const publicPerson = {
  id: true,
  name: true,
  profilePhotoUrl: true,
  profileData: true,
  identityVerificationStatus: true,
  roleSchema: { select: { id: true, roleName: true, description: true } },
} as const;

async function swipe(
  userId: string,
  targetId: string,
  type: "LIKE" | "PASS",
  superLike = false
) {
  if (userId === targetId) throw new AppError(400, "Choose another profile");
  const result = await prisma.$transaction(async (tx) => {
    // Lock both members in the same order so simultaneous reciprocal likes produce one match.
    const active = await tx.$queryRaw<{ id: string }[]>(
      Prisma.sql`SELECT id FROM "User" WHERE id IN (${userId}, ${targetId}) AND "isActive" ORDER BY id FOR UPDATE`
    );
    if (active.length !== 2) throw new AppError(404, "Profile unavailable");
    const pair = { senderId: userId, receiverId: targetId };
    const previous = await tx.interaction.findUnique({
      where: { senderId_receiverId: pair },
    });
    if (previous) {
      if (previous.type === "MATCH") return { matched: true, counted: false };
      if (previous.type === type && previous.superLike === superLike) {
        const reciprocal = type==="LIKE" && await tx.interaction.findUnique({
          where:{senderId_receiverId:{senderId:targetId,receiverId:userId}},
          select:{type:true},
        });
        return { matched:false, passed:type==="PASS", counted:false,
          ...(reciprocal && reciprocal.type==="LIKE"?{pendingMatch:true}:{}) };
      }
      throw new AppError(409, "Rewind your previous swipe first.");
    }
    const now = new Date();
    const plan = await resolveEffectivePlan(tx, userId, now);
    const start=utcDayStart(now);
    if (plan.swipeLimit !== -1) {
      const count = await tx.swipeEvent.count({ where: { userId, createdAt: { gte: start } } });
      if (exceedsDailyLimit(plan.swipeLimit,count))
        throw new AppError(429, "Daily swipe limit reached. Try again tomorrow.", "SWIPE_LIMIT");
    }
    if (type === "LIKE" && plan.interestLimit !== -1) {
      const count = await tx.swipeEvent.count({ where: { userId, isInterest: true, createdAt: { gte: start } } });
      if (exceedsDailyLimit(plan.interestLimit,count))
        throw new AppError(429, "Daily interest limit reached. Try again tomorrow.", "INTEREST_LIMIT");
    }
    await tx.swipeEvent.create({ data: { userId, targetId, isInterest: type === "LIKE" } });
    const reverse = await tx.interaction.findUnique({
      where: {
        senderId_receiverId: { senderId: targetId, receiverId: userId },
      },
    });
    const reciprocal=type==="LIKE" && reverse?.type==="LIKE";
    await tx.interaction.create({data:{...pair,type,superLike}});
    const matched=reciprocal && await finalizeMatchIfAvailable(tx,userId,targetId,now);
    if (!matched && type === "LIKE") {
      await tx.notice.create({
        data: {
          userId: targetId,
          actorId: userId,
          kind: superLike ? "super_like" : "like",
        },
      });
    }
    return { matched, passed: type === "PASS", counted: true, ...(reciprocal&&!matched?{pendingMatch:true}:{}) };
  });
  if (result.counted && type === "LIKE") {
    pushNotice(targetId, result.matched ? "match" : superLike ? "super_like" : "like");
    if (result.matched) pushNotice(userId, "match");
  }
  return result;
}

export const like = (userId: string, target: string) =>
  swipe(userId, target, "LIKE");
export const pass = (userId: string, target: string) =>
  swipe(userId, target, "PASS");
export const superLike = (userId: string, target: string) =>
  swipe(userId, target, "LIKE", true);

export async function rewind(userId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const plan = await resolveEffectivePlan(tx, userId, new Date());
    if (!plan.canRewindSwipe) throw new AppError(403, "Swipe rewind is not included in your plan.", "REWIND_NOT_INCLUDED");
    const event = await tx.swipeEvent.findFirst({
      where: { userId, undone: false },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    if (!event) throw new AppError(409, "No swipe to rewind.");
    const removed = await tx.interaction.deleteMany({
      where: {
        senderId: userId,
        receiverId: event.targetId,
        type: { in: ["PASS", "LIKE"] },
      },
    });
    if (!removed.count)
      throw new AppError(409, "A mutual match cannot be rewound.");
    await tx.notice.deleteMany({
      where: {
        userId: event.targetId,
        actorId: userId,
        kind: { in: ["like", "super_like"] },
      },
    });
    await tx.swipeEvent.update({
      where: { id: event.id },
      data: { undone: true },
    });
    return { rewound: true };
  });
}

export async function getMatches(userId: string) {
  const [viewer, interactions] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: viewerScoreSelect }),
    prisma.interaction.findMany({
      where: { senderId: userId, type: "MATCH", receiver: { isActive: true } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true, updatedAt: true,
        receiver: { select: { ...publicPerson, ...candidateScoreSelect } },
      },
    }),
  ]);
  const scoreCandidate = scoreForViewer(viewer);
  return interactions.map(({ id, updatedAt, receiver }) => {
    const { moduleAnswers, roleSchemaId, identityVerificationStatus, ...person } = receiver;
    return { id, createdAt:updatedAt, receiver: {...person,isVerified:identityVerificationStatus==='VERIFIED'}, ...scoreCandidate({ moduleAnswers, roleSchemaId }) };
  });
}
