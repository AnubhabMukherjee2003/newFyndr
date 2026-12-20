import {discounts,publishedPlans} from "./discounts";
import {getMembership,freeId,selectMembership,resolveEffectivePlan} from "./membership";
import {effectiveMatchLimit,utcDayStart} from "./membership.rules";
import {Router} from "express";
import {z} from "zod";
import {prisma} from "../../lib/prisma";
import {authenticate} from "../../middleware/auth";
import {adminOnly} from "../../middleware/adminOnly";
import {AppError} from "../../middleware/errorHandler";

const plan = z.strictObject({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500),
  pricePaise: z.number().int().min(0).max(2147483647),
  interval: z.enum(["month","year","once"]),
  features: z.array(z.string().trim().min(1).max(160)).max(40),
  swipeLimit: z.number().int().min(-1).max(2147483647),
  interestLimit: z.number().int().min(-1).max(2147483647),
  matchLimit: z.number().int().min(-1).max(2147483647).optional(),
  canSeeWhoLiked: z.boolean(),
  adsVisible: z.boolean(),
  canRewindSwipe: z.boolean(),
  position: z.number().int().min(0).max(100000),
  published: z.boolean(), popular: z.boolean(),
});
const orderBy = [{position:"asc"}, {id:"asc"}] as const;
const planData=(data:z.infer<typeof plan>)=>data.pricePaise>0?{...data,swipeLimit:-1,matchLimit:-1}:data;
export const catalog = Router();
catalog.get("/plans", async (_req,res) => {
  res.json(await publishedPlans());
});
catalog.get("/membership", authenticate, async (req,res)=>{
  const {page}=z.object({page:z.coerce.number().int().min(1).max(1000000).default(1)}).parse(req.query);
  res.json(await getMembership(req.user!.userId,page));
});
catalog.get("/entitlements",authenticate,async(req,res)=>{
  const userId=req.user!.userId;
  const now=new Date(),start=utcDayStart(now);
  const resetAt=new Date(start);resetAt.setUTCDate(start.getUTCDate()+1);
  const [plan,counts,matches]=await Promise.all([
    resolveEffectivePlan(prisma,userId,now),
    prisma.swipeEvent.groupBy({by:["isInterest"],where:{userId,createdAt:{gte:start}},_count:true}),
    prisma.matchEvent.count({where:{userId,createdAt:{gte:start}}}),
  ]);
  const interests=counts.find(row=>row.isInterest)?._count??0;
  const swipes=counts.reduce((sum,row)=>sum+row._count,0);
  const remaining=(limit:number,used:number)=>limit===-1?null:Math.max(0,limit-used);
  res.json({planId:plan.id,planName:plan.name,swipesRemaining:remaining(plan.swipeLimit,swipes),
    interestsRemaining:remaining(plan.interestLimit,interests),matchesRemaining:remaining(effectiveMatchLimit(plan),matches),canSeeWhoLiked:plan.canSeeWhoLiked,canRewindSwipe:plan.canRewindSwipe,resetAt});
});
catalog.post("/membership/select", authenticate, async (req,res)=>{
  const data=z.strictObject({planId:z.string().min(1).max(100)}).parse(req.body);
  res.json(await selectMembership(req.user!.userId,data.planId));
});
export const catalogAdmin = Router();
catalogAdmin.use(authenticate, adminOnly);
catalogAdmin.use("/discounts", discounts);
catalogAdmin.get("/plans", async (_req,res) => {
  res.json(await prisma.membershipPlan.findMany({orderBy:[...orderBy]}));
});
catalogAdmin.post("/plans", async (req,res) => {
  res.status(201).json(await prisma.membershipPlan.create({data:planData(plan.parse(req.body))}));
});
catalogAdmin.put("/plans/:id", async (req,res) => {
  const data=planData(plan.parse(req.body));
  if(req.params.id===freeId && (data.pricePaise!==0 || !data.published)) throw new AppError(400,"The default Free plan must remain published and free.");
  const result = await prisma.membershipPlan.updateMany({where:{id:req.params.id}, data});
  if (!result.count) throw new AppError(404,"Plan not found");
  res.sendStatus(204);
});
catalogAdmin.get("/discover-policy", async (_req,res) => {
  res.json(await prisma.discoveryPolicy.findUniqueOrThrow({where:{id:1}}));
});
catalogAdmin.put("/discover-policy", async (req,res) => {
  const data = z.strictObject({minExperience:z.number().int().min(0).max(100).nullable()}).parse(req.body);
  res.json(await prisma.discoveryPolicy.update({where:{id:1},data}));
});
