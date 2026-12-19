import {Prisma} from "@prisma/client";
import {prisma} from "../../lib/prisma";
import {AppError} from "../../middleware/errorHandler";

export const freeId = "free";
const includePlan = {plan:true} as const;
type Grant = Prisma.MembershipGrantGetPayload<{include:typeof includePlan}>;
type Plan = Prisma.MembershipPlanGetPayload<{}>;
export const latestGrant = {orderBy:[{startsAt:"desc"},{id:"desc"}],take:1,include:includePlan} satisfies Prisma.User$membershipGrantsArgs;

export function membership(free:Plan, latest:Grant|undefined, now:Date) {
  const active = latest && !latest.endedAt && latest.expiresAt > now;
  return {
    plan: active ? latest.plan : free,
    expiresAt: active ? latest.expiresAt : null,
    startsAt: active ? latest.startsAt : null,
    lastGrant: latest ? {
      id:latest.id, planName:latest.plan.name, startsAt:latest.startsAt,
      expiresAt:latest.expiresAt, endedAt:latest.endedAt,
      status:latest.endedAt && latest.endedAt < latest.expiresAt ? "ended" : latest.expiresAt <= now ? "expired" : "active"
    } : null
  };
}

export function freePlan() {
  return prisma.membershipPlan.findUniqueOrThrow({where:{id:freeId}});
}

export async function getMembership(userId:string, page=1) {
  const now = new Date();
  const [free,user,history] = await Promise.all([
    freePlan(),
    prisma.user.findUnique({where:{id:userId,role:"USER"},select:{createdAt:true,membershipGrants:latestGrant}}),
    prisma.membershipGrant.findMany({where:{userId},include:includePlan,orderBy:[{startsAt:"desc"},{id:"desc"}],skip:(page-1)*50,take:51})
  ]);
  if (!user) throw new AppError(404,"Member not found");
  return {
    current:membership(free,user.membershipGrants[0],now),
    memberSince:user.createdAt,
    history:history.slice(0,50).map(g=>({id:g.id,planName:g.plan.name,startsAt:g.startsAt,expiresAt:g.expiresAt,endedAt:g.endedAt,
      status:g.endedAt && g.endedAt < g.expiresAt ? "ended" : g.expiresAt <= now ? "expired" : "active"})),
    nextPage:history.length>50 ? page+1 : null
  };
}

export async function assignMembership(userId:string,planId:string,expiresAt:Date|null) {
  return prisma.$transaction(async tx=>{
    const locked = await tx.$queryRaw<{id:string}[]>`SELECT id FROM "User" WHERE id=${userId} AND role='USER' FOR UPDATE`;
    if (!locked.length) throw new AppError(404,"Member not found");
    const now = new Date();
    if (planId!==freeId && (!expiresAt || expiresAt<=now)) throw new AppError(400,"Choose a future expiry date.");
    const plan=await tx.membershipPlan.findUnique({where:{id:planId}});
    if (!plan?.published) throw new AppError(400,"Choose a published plan.");
    if (planId===freeId && expiresAt) throw new AppError(400,"Free has no expiry.");
    // Repeating an assignment with the same expiry is idempotent.
    const open=await tx.membershipGrant.findFirst({where:{userId,endedAt:null}});
    if (open && open.planId===planId && open.expiresAt.getTime()===expiresAt?.getTime()) return;
    if (open) await tx.membershipGrant.update({where:{id:open.id},data:{endedAt:now}});
    if (planId!==freeId && expiresAt) await tx.membershipGrant.create({data:{userId,planId,startsAt:now,expiresAt}});
  },{maxWait:15000,timeout:20000});
}
