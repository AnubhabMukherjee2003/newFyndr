import {Prisma} from "@prisma/client";
import {prisma} from "../../lib/prisma";
import {AppError} from "../../middleware/errorHandler";
import {alreadyOnPlan,grantIsActive,planExpiry} from "./membership.rules";
import {bestDiscount} from "./discounts";

export const freeId = "free";
const includePlan = {plan:true} as const;
type Grant = Prisma.MembershipGrantGetPayload<{include:typeof includePlan}>;
type Plan = Prisma.MembershipPlanGetPayload<{}>;
export const latestGrant = {orderBy:[{endedAt:{sort:"desc",nulls:"first"}},{startsAt:"desc"},{id:"desc"}],take:1,include:includePlan} satisfies Prisma.User$membershipGrantsArgs;

function grantStatus(grant:Grant, now:Date) {
  if (grant.endedAt && (!grant.expiresAt || grant.endedAt < grant.expiresAt)) return "ended" as const;
  if (grant.expiresAt && grant.expiresAt <= now) return "expired" as const;
  return "active" as const;
}

export function membership(free:Plan, latest:Grant|undefined, now:Date) {
  const active = grantIsActive(latest,now);
  return {
    plan: active ? latest!.plan : free,
    expiresAt: active ? latest!.expiresAt : null,
    startsAt: active ? latest!.startsAt : null,
    lastGrant: latest ? {
      id:latest.id, planName:latest.plan.name, startsAt:latest.startsAt,
      expiresAt:latest.expiresAt, endedAt:latest.endedAt,
      status:grantStatus(latest,now)
    } : null
  };
}

export async function resolveEffectivePlan(tx:Prisma.TransactionClient,userId:string,now=new Date()) {
  const grant=await tx.membershipGrant.findFirst({where:{userId,endedAt:null},include:{plan:true},orderBy:[{startsAt:"desc"},{id:"desc"}]});
  if(grantIsActive(grant,now)) return grant!.plan;
  return tx.membershipPlan.findUniqueOrThrow({where:{id:freeId}});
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
      status:grantStatus(g,now)})),
    nextPage:history.length>50 ? page+1 : null
  };
}

async function assignWithinTransaction(tx:Prisma.TransactionClient,userId:string,planId:string,expiresAt:Date|null) {
  const now = new Date();
  const plan=await tx.membershipPlan.findUnique({where:{id:planId}});
  if (!plan?.published) throw new AppError(400,"Choose a published plan.");
  if (planId===freeId && (plan.pricePaise!==0 || expiresAt)) throw new AppError(400,"Free must remain free and has no expiry.");
  if (planId!==freeId && ((plan.interval!=="once" && !expiresAt) || (expiresAt && expiresAt<=now))) throw new AppError(400,"Choose a future expiry date.");
  await replaceMembershipGrant(tx,userId,planId,expiresAt,now);
}

// The caller holds the member row lock. Paid fulfillment uses the validated purchase snapshot.
export async function replaceMembershipGrant(tx:Prisma.TransactionClient,userId:string,planId:string,expiresAt:Date|null,now=new Date()) {
  const open=await tx.membershipGrant.findFirst({where:{userId,endedAt:null}});
  if (open && open.planId===planId && (open.expiresAt?.getTime() ?? null)===(expiresAt?.getTime() ?? null)) return;
  if (open) await tx.membershipGrant.update({where:{id:open.id},data:{endedAt:now}});
  await tx.membershipGrant.create({data:{userId,planId,startsAt:now,expiresAt}});
}

export async function assignMembership(userId:string,planId:string,expiresAt:Date|null) {
  return prisma.$transaction(async tx=>{
    const locked = await tx.$queryRaw<{id:string}[]>`SELECT id FROM "User" WHERE id=${userId} AND role='USER' FOR UPDATE`;
    if (!locked.length) throw new AppError(404,"Member not found");
    await assignWithinTransaction(tx,userId,planId,expiresAt);
  },{maxWait:15000,timeout:20000});
}

export async function selectMembership(userId:string,planId:string) {
  await prisma.$transaction(async tx=>{
    const locked=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "User" WHERE id=${userId} AND role='USER' FOR UPDATE`;
    if(!locked.length) throw new AppError(404,"Member not found");
    const plan=await tx.membershipPlan.findUnique({where:{id:planId}});
    if(!plan?.published) throw new AppError(400,"Choose a published plan.");
    const now=new Date();
    const current=await tx.membershipGrant.findFirst({where:{userId,endedAt:null,OR:[{expiresAt:null},{expiresAt:{gt:now}}]}});
    if(alreadyOnPlan(current,planId,now))return;
    const offers=await tx.planDiscount.findMany({where:{planId,enabled:true,startsAt:{lte:now},expiresAt:{gt:now}},orderBy:{id:"asc"}});
    if((bestDiscount(plan,offers)?.pricePaise??plan.pricePaise)>0) throw new AppError(402,"Complete payment to activate this plan.","PAYMENT_REQUIRED");
    const expiresAt=planExpiry(plan.id,plan.interval,new Date());
    await assignWithinTransaction(tx,userId,planId,expiresAt);
  },{maxWait:15000,timeout:20000});
  return getMembership(userId);
}
