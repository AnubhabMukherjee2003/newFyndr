import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { authenticate } from "../../middleware/auth";
import { adminOnly } from "../../middleware/adminOnly";
import { AppError } from "../../middleware/errorHandler";

const slugSchema = z.enum(["terms", "privacy", "auth-notice"]);
const pageUpdate = z.strictObject({
  content: z.string().trim().min(1).max(20000),
});
const faqData = z.strictObject({
  question: z.string().trim().min(1).max(300),
  answer: z.string().trim().min(1).max(5000),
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
  return result;
}
async function listFaqs() {
  return prisma.faq.findMany({orderBy: [{displayOrder: "asc"}, {id: "asc"}]});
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
  if (slug === "auth-notice" && data.content.length > 300) {
    throw new AppError(400,"The sign-in notice must be 300 characters or fewer.");
  }
  const count = await prisma.cmsPage.updateMany({where: {slug}, data});
  if (!count.count) throw new AppError(404,"Content page unavailable");
  res.sendStatus(204);
});

adminFaqs.use(authenticate,adminOnly);
adminFaqs.get("/",async (_req,res)=>{res.json(await listFaqs());});
adminFaqs.post("/",async (req,res)=>{
  const data = faqData.parse(req.body);
  res.status(201).json(await prisma.faq.create({data}));
});
adminFaqs.patch("/:id",async(req,res)=>{
  const id = idSchema.parse(req.params.id);
  const data = faqData.partial().refine(value=>Object.keys(value).length>0).parse(req.body);
  const result = await prisma.faq.updateMany({where:{id},data});
  if (!result.count) throw new AppError(404,"FAQ not found");
  res.sendStatus(204);
});
adminFaqs.delete("/:id",async(req,res)=>{
  const result = await prisma.faq.deleteMany({where:{id:idSchema.parse(req.params.id)}});
  if (!result.count) throw new AppError(404,"FAQ not found");
  res.sendStatus(204);
});
