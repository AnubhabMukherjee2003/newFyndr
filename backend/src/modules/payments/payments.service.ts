import {Prisma,MembershipPayment} from "@prisma/client";
import {prisma} from "../../lib/prisma";
import {AppError} from "../../middleware/errorHandler";
import {bestDiscount} from "../admin/discounts";
import {replaceMembershipGrant,getMembership} from "../admin/membership";
import {alreadyOnPlan,planExpiry} from "../admin/membership.rules";
import * as razorpay from "./razorpay.client";
import {capturedPayment,confirmedCapture,ProviderLink} from "./payment.rules";

const transactionOptions={maxWait:15000,timeout:20000};
async function lockMember(tx:Prisma.TransactionClient,userId:string){
  const rows=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "User" WHERE id=${userId} AND role='USER' FOR UPDATE`;
  if(!rows.length)throw new AppError(404,"Member not found");
}
function present(p:MembershipPayment) {
  return {id:p.id,planId:p.planId,planName:p.planName,interval:p.interval,amountPaise:p.amountPaise,status:p.status,
    checkoutUrl:p.status==="pending"?p.checkoutUrl:null,createdAt:p.createdAt,expiresAt:p.expiresAt,paidAt:p.paidAt,providerPaymentId:p.providerPaymentId};
}
function validateLink(p:MembershipPayment,link:ProviderLink){
  if(link.reference_id!==p.id || link.amount!==p.amountPaise || link.currency!=="INR" ||
    (p.providerLinkId&&p.providerLinkId!==link.id)||!/^plink_[A-Za-z0-9]+$/.test(link.id))
    throw new AppError(502,"Payment details could not be verified.","PAYMENT_MISMATCH");
}
async function reconcile(p:MembershipPayment,link:ProviderLink) {
  validateLink(p,link);
  const captured=capturedPayment(link,p.id,p.amountPaise);
  if(link.status==="paid"&&!captured)throw new AppError(502,"The captured payment could not be verified.","PAYMENT_MISMATCH");
  const details=captured?await razorpay.getPayment(captured):null;
  const refunded=!!details && details.id===captured && details.amount===p.amountPaise && details.currency==="INR" && details.amount_refunded>0;
  if(details&&!refunded&&!confirmedCapture(details,captured!,p.amountPaise))
    throw new AppError(502,"The payment is not fully captured.","PAYMENT_MISMATCH");
  return prisma.$transaction(async tx=>{
    if(p.userId)await tx.$queryRaw`SELECT id FROM "User" WHERE id=${p.userId} FOR UPDATE`;
    const locked=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "MembershipPayment" WHERE id=${p.id} FOR UPDATE`;
    if(!locked.length)throw new AppError(404,"Payment not found");
    const fresh=await tx.membershipPayment.findUniqueOrThrow({where:{id:p.id}});
    if(fresh.status!=="pending")return fresh;
    if(captured){
      const now=new Date();
      if(refunded)return tx.membershipPayment.update({where:{id:fresh.id},data:{status:"refunded",providerLinkId:link.id,providerPaymentId:captured,paidAt:now}});
      if(fresh.userId)await replaceMembershipGrant(tx,fresh.userId,fresh.planId,planExpiry(fresh.planId,fresh.interval,now),now);
      return tx.membershipPayment.update({where:{id:fresh.id},data:{status:"paid",providerLinkId:link.id,providerPaymentId:captured,paidAt:now}});
    }
    const status=link.status==="expired"||link.status==="cancelled"?link.status:"pending";
    return tx.membershipPayment.update({where:{id:fresh.id},data:{status,providerLinkId:link.id,checkoutUrl:link.short_url}});
  },transactionOptions);
}
async function recoverLink(p:MembershipPayment){
  return p.providerLinkId?razorpay.getLink(p.providerLinkId):razorpay.findLink(p.id);
}
async function sync(p:MembershipPayment){
  if(p.status!=="pending")return p;
  const link=await recoverLink(p);
  if(link)return reconcile(p,link);
  if(p.expiresAt<=new Date()){
    await prisma.membershipPayment.updateMany({where:{id:p.id,status:"pending",providerLinkId:null},data:{status:"expired"}});
    return prisma.membershipPayment.findUniqueOrThrow({where:{id:p.id}});
  }
  return p;
}
async function checkout(p:MembershipPayment){
  if(p.status!=="pending")return p;
  let link=await recoverLink(p);
  if(!link){
    if(p.expiresAt.getTime()-Date.now()<16*60_000)throw new AppError(409,"This checkout is expiring. Cancel it and try again.","CHECKOUT_EXPIRING");
    try{link=await razorpay.createLink({reference:p.id,amount:p.amountPaise,description:"Match "+p.planName+" membership",expiry:p.expiresAt});}
    catch(error){link=await razorpay.findLink(p.id);if(!link)throw error;}
  }
  return reconcile(p,link);
}
export async function createPayment(userId:string,planId:string,expectedAmountPaise:number){
  razorpay.requireRazorpay();
  const previous=await prisma.membershipPayment.findFirst({where:{userId,status:"pending"}});
  if(previous)await sync(previous);
  const payment=await prisma.$transaction(async tx=>{
    await lockMember(tx,userId);
    const pending=await tx.membershipPayment.findFirst({where:{userId,status:"pending"}});
    if(pending){
      if(pending.planId!==planId)throw new AppError(409,"Finish or cancel your existing checkout first.","CHECKOUT_PENDING");
      if(pending.amountPaise!==expectedAmountPaise)throw new AppError(409,"The existing checkout has a different price. Cancel it before selecting this price.","PRICE_CHANGED");
      return pending;
    }
    const now=new Date();
    const plan=await tx.membershipPlan.findUnique({where:{id:planId}});
    if(!plan?.published)throw new AppError(400,"Choose a published plan.");
    const current=await tx.membershipGrant.findFirst({where:{userId,endedAt:null,OR:[{expiresAt:null},{expiresAt:{gt:now}}]}});
    if(alreadyOnPlan(current,planId,now))throw new AppError(409,"You already have this active plan.","ALREADY_ON_PLAN");
    const offers=await tx.planDiscount.findMany({where:{planId,enabled:true,startsAt:{lte:now},expiresAt:{gt:now}},orderBy:{id:"asc"}});
    const amount=bestDiscount(plan,offers)?.pricePaise??plan.pricePaise;
    if(amount!==expectedAmountPaise)throw new AppError(409,"The plan price changed. Reload plans and confirm again.","PRICE_CHANGED");
    if(amount<=0)throw new AppError(400,"This plan can be selected without payment.");
    return tx.membershipPayment.create({data:{userId,planId,planName:plan.name,interval:plan.interval,amountPaise:amount,expiresAt:new Date(now.getTime()+30*60_000)}});
  },transactionOptions);
  return present(await checkout(payment));
}
async function owned(userId:string,id:string){
  const p=await prisma.membershipPayment.findFirst({where:{id,userId}});
  if(!p)throw new AppError(404,"Payment not found");
  return p;
}
export async function verifyPayment(userId:string,id:string){
  const payment=await sync(await owned(userId,id));
  return {payment:present(payment),membership:await getMembership(userId)};
}
export async function cancelPayment(userId:string,id:string){
  let p=await owned(userId,id);
  if(p.status==="pending"){
    const link=await recoverLink(p);
    if(link){
      if(link.status==="created"){
        try{p=await reconcile(p,await razorpay.cancelLink(link.id));}
        catch{p=await reconcile(p,await razorpay.getLink(link.id));}
      }else p=await reconcile(p,link);
    }else if(p.expiresAt<=new Date()){
      p=await sync(p);
    }else throw new AppError(409,"Checkout is still being prepared. Try again shortly.","CHECKOUT_PENDING");
  }
  return {payment:present(p),membership:await getMembership(userId)};
}
export async function listPayments(userId:string,page:number){
  const rows=await prisma.membershipPayment.findMany({where:{userId},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*50,take:51});
  const pending=await prisma.membershipPayment.findFirst({where:{userId,status:"pending"}});
  return {items:rows.slice(0,50).map(present),pending:pending?present(pending):null,nextPage:rows.length>50?page+1:null};
}
export async function reconcileWebhook(reference:string,linkId:string,event:string){
  const p=await prisma.membershipPayment.findUnique({where:{id:reference}});
  if(!p||p.status!=="pending")return;
  if(p.providerLinkId&&p.providerLinkId!==linkId)throw new AppError(400,"Payment link mismatch.");
  const result=await reconcile(p,await razorpay.getLink(linkId));
  if(event==="payment_link.paid"&&result.status==="pending")throw new AppError(503,"Payment confirmation is still pending.");
}
