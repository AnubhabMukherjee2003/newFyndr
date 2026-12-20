import {Prisma} from "@prisma/client";
import type {Application} from "express";
import {prisma} from "../../lib/prisma";
import {resolveEffectivePlan} from "../admin/membership";
import {effectiveMatchLimit,exceedsDailyLimit,utcDayStart} from "../admin/membership.rules";
import {pushNotice} from "../community/push";

type Pair = {firstId:string;secondId:string;pendingAt:Date};

// Both member rows must already be locked in ascending order by the caller.
export async function finalizeMatchIfAvailable(tx:Prisma.TransactionClient,firstId:string,secondId:string,now:Date) {
  const start=utcDayStart(now);
  for(const userId of [firstId,secondId]){
    const plan=await resolveEffectivePlan(tx,userId,now);
    const limit=effectiveMatchLimit(plan);
    if(limit!==-1 && exceedsDailyLimit(limit,await tx.matchEvent.count({where:{userId,createdAt:{gte:start}}})))return false;
  }
  const changed=await tx.interaction.updateMany({where:{type:"LIKE",OR:[
    {senderId:firstId,receiverId:secondId},{senderId:secondId,receiverId:firstId},
  ]},data:{type:"MATCH",updatedAt:now}});
  if(changed.count!==2)throw Error("Both reciprocal likes must exist before a match is created.");
  await tx.matchEvent.createMany({data:[{userId:firstId,createdAt:now},{userId:secondId,createdAt:now}]});
  await tx.notice.createMany({data:[
    {userId:firstId,actorId:secondId,kind:"match"},
    {userId:secondId,actorId:firstId,kind:"match"},
  ]});
  return true;
}

export function emitMatchChanged(app:Application,firstId:string,secondId:string,initiator?:string) {
  app.emit("notice:changed",firstId);
  app.emit("notice:changed",secondId);
  // The initiating view reconciles its own HTTP result; peers get a live refresh.
  if(initiator!==firstId)app.emit("matching:changed",firstId,secondId);
  if(initiator!==secondId)app.emit("matching:changed",secondId,firstId);
  app.emit("chat:changed",firstId,secondId);
}

// Reciprocal LIKE rows are the durable pending queue. Rewind, role change and
// account deletion already remove those rows through the normal interaction paths.
export async function settlePendingMatches(app:Application) {
  let cursor:Pair|undefined;
  do {
    const page:Pair[]=await prisma.$queryRaw<Pair[]>(Prisma.sql`
      SELECT a."senderId" AS "firstId",a."receiverId" AS "secondId",
        GREATEST(a."createdAt",b."createdAt") AS "pendingAt"
      FROM "Interaction" a
      JOIN "Interaction" b ON b."senderId"=a."receiverId" AND b."receiverId"=a."senderId"
      JOIN "User" u ON u.id=a."senderId" AND u."isActive"
      JOIN "User" v ON v.id=a."receiverId" AND v."isActive"
      WHERE a.type='LIKE' AND b.type='LIKE' AND a."senderId"<a."receiverId"
      ${cursor?Prisma.sql`AND (GREATEST(a."createdAt",b."createdAt"),a."senderId",a."receiverId") >
        (${cursor.pendingAt},${cursor.firstId},${cursor.secondId})`:Prisma.empty}
      ORDER BY "pendingAt","firstId","secondId" LIMIT 100
    `);
    if(!page.length)return;
    for(const pair of page){
      const {firstId,secondId}=pair;
      try{
        const matched=await prisma.$transaction(async tx=>{
          const active=await tx.$queryRaw<{id:string}[]>(Prisma.sql`SELECT id FROM "User" WHERE id IN (${firstId},${secondId}) AND "isActive" ORDER BY id FOR UPDATE`);
          if(active.length!==2)return false;
          const likes=await tx.interaction.count({where:{type:"LIKE",OR:[
            {senderId:firstId,receiverId:secondId},{senderId:secondId,receiverId:firstId},
          ]}});
          if(likes!==2)return false;
          return finalizeMatchIfAvailable(tx,firstId,secondId,new Date());
        },{maxWait:15000,timeout:20000});
        if(matched){
          emitMatchChanged(app,firstId,secondId);
          pushNotice(firstId,"match");pushNotice(secondId,"match");
        }
      }catch(error){console.warn("Pending match settlement failed",error instanceof Error?error.message:"Unknown error");}
    }
    cursor=page[page.length-1];
    if(page.length<100)return;
  }while(cursor);
}

export function startPendingMatchWorker(app:Application) {
  let running=false;
  async function run(){
    if(running)return;
    running=true;
    try{await settlePendingMatches(app);}
    catch(error){console.warn("Pending match scan failed",error instanceof Error?error.message:"Unknown error");}
    finally{running=false;}
  }
  void run();
  const timer=setInterval(()=>{void run();},60_000);
  timer.unref();
  return ()=>clearInterval(timer);
}
