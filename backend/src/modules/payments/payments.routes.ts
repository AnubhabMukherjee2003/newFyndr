import {Router,Request,Response} from "express";
import {z} from "zod";
import {authenticate} from "../../middleware/auth";
import {AppError} from "../../middleware/errorHandler";
import {env} from "../../config/env";
import {verifyWebhook} from "./payment.rules";
import * as service from "./payments.service";

export const payments=Router();
payments.use(authenticate);
payments.get("/",async(req,res)=>{
  const {page}=z.object({page:z.coerce.number().int().min(1).max(1000000).default(1)}).parse(req.query);
  res.json(await service.listPayments(req.user!.userId,page));
});
payments.post("/",async(req,res)=>{
  const input=z.strictObject({planId:z.string().min(1).max(100),expectedAmountPaise:z.number().int().positive()}).parse(req.body);
  res.status(201).json(await service.createPayment(req.user!.userId,input.planId,input.expectedAmountPaise));
});
payments.post("/:id/verify",async(req,res)=>res.json(await service.verifyPayment(req.user!.userId,req.params.id)));
payments.post("/:id/cancel",async(req,res)=>res.json(await service.cancelPayment(req.user!.userId,req.params.id)));

export async function paymentWebhook(req:Request,res:Response) {
  if(!env.RAZORPAY_WEBHOOK_SECRET)throw new AppError(503,"Payment webhook is unavailable.");
  if(!Buffer.isBuffer(req.body)||!verifyWebhook(req.body,req.get("x-razorpay-signature")??"",env.RAZORPAY_WEBHOOK_SECRET))
    throw new AppError(401,"Invalid webhook signature.");
  const event=z.object({event:z.string(),payload:z.unknown()}).parse(JSON.parse(req.body.toString("utf8")));
  if(["payment_link.paid","payment_link.expired","payment_link.cancelled"].includes(event.event)){
    const {payment_link:{entity}}=z.object({payment_link:z.object({entity:z.object({id:z.string().regex(/^plink_[A-Za-z0-9]+$/),reference_id:z.string().max(40)})})}).parse(event.payload);
    await service.reconcileWebhook(entity.reference_id,entity.id,event.event);
  }
  res.sendStatus(200);
}
