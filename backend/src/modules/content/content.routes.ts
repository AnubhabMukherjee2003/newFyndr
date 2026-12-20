import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/auth";
import { adminOnly } from "../../middleware/adminOnly";
import { AppError } from "../../middleware/errorHandler";
import { decodeContent, encodeContent } from "./richContent";

const slugSchema = z.enum(["terms", "privacy", "auth-notice"]);
const pageUpdate = z.strictObject({
  content: z.string().trim().min(1).max(20000),
  richContent: z.unknown().optional(),
});
const faqData = z.strictObject({
  question: z.string().trim().min(1).max(300),
  answer: z.string().trim().min(1).max(5000),
  richContent: z.unknown().optional(),
  displayOrder: z.number().int().min(0).max(100000).optional(),
});
const idSchema = z.coerce.number().int().positive().max(2147483647);

export const cmsPages = Router();
export const publicFaqs = Router();
export const adminCmsPages = Router();
export const adminFaqs = Router();

async function page(slug: string) {
  const result = await prisma.cmsPage.findUnique({where: {slug}});
  if (!result) throw new AppError(404, "Content page unavailable");
  const {plain,richContent}=decodeContent(result.content);
  return {...result,content:plain,richContent};
}
function faqResponse<T extends {answer:string}>(row:T) {
  const {plain,richContent}=decodeContent(row.answer);
  return {...row,answer:plain,richContent};
}
async function listFaqs() {
  const rows=await prisma.faq.findMany({orderBy: [{displayOrder: "asc"}, {id: "asc"}]});
  return rows.map(faqResponse);
}

cmsPages.get("/:slug", async (req,res)=>{
  res.json(await page(slugSchema.parse(req.params.slug)));
});
publicFaqs.get("/", async (_req,res)=>{res.json(await listFaqs());});

adminCmsPages.use(authenticate,adminOnly);
adminCmsPages.get("/:slug",async (req,res)=>{
  res.json(await page(slugSchema.parse(req.params.slug)));
});
adminCmsPages.patch("/:slug",async (req,res)=>{
  const slug = slugSchema.parse(req.params.slug);
  const data = pageUpdate.parse(req.body);
  const content=encodeContent(data.content,data.richContent,slug==="auth-notice"?300:20000);
  const count = await prisma.cmsPage.updateMany({where: {slug}, data:{content}});
  if (!count.count) throw new AppError(404,"Content page unavailable");
  res.sendStatus(204);
});

adminFaqs.use(authenticate,adminOnly);
adminFaqs.get("/",async (_req,res)=>{res.json(await listFaqs());});
adminFaqs.post("/",async (req,res)=>{
  const {answer,richContent,...data}=faqData.parse(req.body);
  const row=await prisma.faq.create({data:{...data,answer:encodeContent(answer,richContent,5000)}});
  res.status(201).json(faqResponse(row));
});
adminFaqs.patch("/:id",async(req,res)=>{
  const id = idSchema.parse(req.params.id);
  const {answer,richContent,...data}=faqData.partial().refine(value=>Object.keys(value).length>0).parse(req.body);
  const updatedAnswer=answer!==undefined||richContent!==undefined?encodeContent(answer??"",richContent,5000):undefined;
  const result = await prisma.faq.updateMany({where:{id},data:{...data,...(updatedAnswer!==undefined?{answer:updatedAnswer}:{})}});
  if (!result.count) throw new AppError(404,"FAQ not found");
  res.sendStatus(204);
});
adminFaqs.delete("/:id",async(req,res)=>{
  const result = await prisma.faq.deleteMany({where:{id:idSchema.parse(req.params.id)}});
  if (!result.count) throw new AppError(404,"FAQ not found");
  res.sendStatus(204);
});
