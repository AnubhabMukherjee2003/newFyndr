import {assignMembership,freePlan,getMembership,latestGrant,membership} from "./membership";
import {Router} from "express";
import bcrypt from "bcrypt";
import {Prisma} from "@prisma/client";
import {z} from "zod";
import {prisma} from "../../lib/prisma";
import {authenticate} from "../../middleware/auth";
import {adminOnly} from "../../middleware/adminOnly";
import {AppError} from "../../middleware/errorHandler";
import {deleteMember} from "../community/deleteMember";

export const members = Router();
members.use(authenticate, adminOnly);
const select = {id:true,name:true,email:true,roleSchema:{select:{roleName:true}},isActive:true,adminVerified:true,createdAt:true,membershipGrants:latestGrant} as const;
members.get("/members", async (req,res) => {
  const q = z.object({page:z.coerce.number().int().min(1).max(1000000).default(1),
    search:z.string().trim().max(200).default(""),roleId:z.string().optional(),planId:z.string().optional()}).parse(req.query);
  const now=new Date();
  const activeGrant={endedAt:null,OR:[{expiresAt:null},{expiresAt:{gt:now}}]};
  const where: Prisma.UserWhereInput = {role:"USER", roleSchemaId:q.roleId,
    ...(q.planId && {membershipGrants:q.planId==="free"?{none:{...activeGrant,planId:{not:"free"}}}:{some:{...activeGrant,planId:q.planId}}}),
    ...(q.search && {OR:[{email:{contains:q.search,mode:"insensitive"}},{name:{contains:q.search,mode:"insensitive"}}]})};
  const [total,items,free] = await Promise.all([prisma.user.count({where}),
    prisma.user.findMany({where,select,take:50,skip:(q.page-1)*50,orderBy:[{createdAt:"desc"},{id:"asc"}]}),freePlan()]);
  res.json({items:items.map(({membershipGrants,...member})=>({...member,membership:membership(free,membershipGrants[0],now)})),total});
});
members.post("/members", async (req,res) => {
  const data = z.strictObject({name:z.string().trim().min(1).max(200),email:z.email(),
    password:z.string().min(8).max(72),roleSchemaId:z.string().nullable()}).parse(req.body);
  if (data.roleSchemaId && !await prisma.roleSchema.count({where:{id:data.roleSchemaId,isActive:true}}))
    throw new AppError(400,"Choose an active role");
  try {
    const passwordHash = await bcrypt.hash(data.password,12);
    const {membershipGrants,...member}=await prisma.$transaction(async tx=>{
      const free=await tx.membershipPlan.findUniqueOrThrow({where:{id:"free"}});
      if(!free.published || free.pricePaise!==0) throw new AppError(500,"Default Free plan is not configured");
      return tx.user.create({data:{name:data.name,email:data.email.toLowerCase(),passwordHash,roleSchemaId:data.roleSchemaId,
        membershipGrants:{create:{plan:{connect:{id:free.id}},startsAt:new Date(),expiresAt:null}}},select});
    });
    res.status(201).json({...member,membership:membership(await freePlan(),membershipGrants[0],new Date())});
  } catch(e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code==="P2002") throw new AppError(409,"Email already registered");
    throw e;
  }
});
members.get("/members/:id/membership",async (req,res)=>{
  const {page}=z.object({page:z.coerce.number().int().min(1).max(1000000).default(1)}).parse(req.query);
  res.json(await getMembership(req.params.id,page));
});
members.put("/members/:id/membership",async (req,res)=>{
  const data=z.strictObject({planId:z.string().min(1),expiresAt:z.iso.datetime({offset:true}).nullable()}).parse(req.body);
  await assignMembership(req.params.id,data.planId,data.expiresAt?new Date(data.expiresAt):null);
  res.sendStatus(204);
});
members.patch("/members/:id", async (req,res) => {
  const data = z.strictObject({isActive:z.boolean().optional(), adminVerified:z.boolean().optional()})
    .refine(value=>Object.keys(value).length>0).parse(req.body);
  const updated = await prisma.user.updateMany({where:{id:req.params.id,role:"USER"},data});
  if (!updated.count) throw new AppError(404,"Member not found");
  if (data.isActive===false) req.app.emit("chat:deactivated",req.params.id);
  res.sendStatus(204);
});
members.delete("/members/:id", async (req,res) => {
  await deleteMember(req.app,req.params.id);
  res.sendStatus(204);
});

members.get("/dashboard", async (req,res) => {
  const q = z.object({from:z.iso.date(),to:z.iso.date()}).parse(req.query);
  const day = 86400000;
  const start = new Date(q.from), end = new Date(Date.parse(q.to)+day);
  if (end<=start) throw new AppError(400,"End date must follow start date");
  const prior = new Date(2*start.getTime()-end.getTime());
  // Aggregate both windows in one database snapshot and count each mutual pair once.
  const metrics = await prisma.$queryRaw<{title:string;value:number;previous:number}[]>`
    WITH registrations AS (
      SELECT "roleSchemaId",
        COUNT(*) FILTER (WHERE "createdAt" >= ${start})::int AS value,
        COUNT(*) FILTER (WHERE "createdAt" < ${start})::int AS previous
      FROM "User" WHERE role='USER' AND "createdAt" >= ${prior} AND "createdAt" < ${end}
      GROUP BY "roleSchemaId"
    ), matched_pairs AS (
      SELECT MAX("updatedAt") AS matched FROM "Interaction" WHERE type='MATCH'
      GROUP BY LEAST("senderId","receiverId"), GREATEST("senderId","receiverId")
    ), metrics AS (
      SELECT 0 AS ordering, 'Total users' AS title, COALESCE(SUM(value),0)::int AS value,
        COALESCE(SUM(previous),0)::int AS previous FROM registrations
      UNION ALL
      SELECT 1,r."roleName",COALESCE(u.value,0),COALESCE(u.previous,0)
        FROM "RoleSchema" r LEFT JOIN registrations u ON r.id=u."roleSchemaId"
      UNION ALL
      SELECT 2,'Total interests', COUNT(*) FILTER (WHERE "createdAt" >= ${start})::int,
        COUNT(*) FILTER (WHERE "createdAt" < ${start})::int FROM "Interaction"
        WHERE type IN ('LIKE','MATCH') AND "createdAt" >= ${prior} AND "createdAt" < ${end}
      UNION ALL
      SELECT 3,'Mutual matches',COUNT(*) FILTER (WHERE matched >= ${start})::int,
        COUNT(*) FILTER (WHERE matched < ${start})::int FROM matched_pairs
        WHERE matched >= ${prior} AND matched < ${end}
    ) SELECT title,value,previous FROM metrics ORDER BY ordering,title`;
  res.json(metrics);
});
