import {Router} from "express";
import {z} from "zod";
import {prisma} from "../../lib/prisma";
import {AppError} from "../../middleware/errorHandler";

const input=z.strictObject({
  planId:z.string().min(1),name:z.string().trim().min(1).max(80),
  kind:z.enum(["percent","fixed"]),value:z.number().int().positive().max(2147483647),
  startsAt:z.iso.datetime({offset:true}),expiresAt:z.iso.datetime({offset:true}),enabled:z.boolean()
}).refine(d=>d.kind!=="percent" || d.value<=100,{message:"Percentage must be at most 100."})
  .refine(d=>Date.parse(d.expiresAt)>Date.parse(d.startsAt),{message:"Expiry must follow the start date."});
async function payload(body:unknown) {
  const d=input.parse(body);
  const plan=await prisma.membershipPlan.findUnique({where:{id:d.planId}});
  if (!plan || plan.id==="free" || plan.pricePaise===0) throw new AppError(400,"Choose a priced plan.");
  return {...d,startsAt:new Date(d.startsAt),expiresAt:new Date(d.expiresAt)};
}
export const discounts=Router();
discounts.get("/",async (_req,res)=>res.json(await prisma.planDiscount.findMany({orderBy:[{startsAt:"desc"},{id:"asc"}]})));
discounts.post("/",async (req,res)=>res.status(201).json(await prisma.planDiscount.create({data:await payload(req.body)})));
discounts.put("/:id",async (req,res)=>{
  const result=await prisma.planDiscount.updateMany({where:{id:req.params.id},data:await payload(req.body)});
  if(!result.count) throw new AppError(404,"Discount not found");
  res.sendStatus(204);
});

export async function publishedPlans() {
  const now=new Date();
  const plans=await prisma.membershipPlan.findMany({where:{published:true},orderBy:[{position:"asc"},{id:"asc"}],
    include:{discounts:{where:{enabled:true,startsAt:{lte:now},expiresAt:{gt:now}},orderBy:{id:"asc"}}}});
  return plans.map(({discounts:offers,...plan})=>{
    const best=bestDiscount(plan,offers);
    return {...plan,discount:best};
  });
}

export function bestDiscount(plan:{pricePaise:number},offers:{id:string;name:string;kind:string;value:number;expiresAt:Date}[]) {
  return offers.reduce<{id:string;name:string;pricePaise:number;expiresAt:Date}|null>((result,offer)=>{
      const saved=offer.kind==="percent"?Math.floor(plan.pricePaise*offer.value/100):offer.value;
      const pricePaise=Math.max(0,plan.pricePaise-saved);
      return pricePaise<(result?.pricePaise??plan.pricePaise)?{id:offer.id,name:offer.name,pricePaise,expiresAt:offer.expiresAt}:result;
    },null);
}
