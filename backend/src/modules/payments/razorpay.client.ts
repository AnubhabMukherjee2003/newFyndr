import {env} from "../../config/env";
import {AppError} from "../../middleware/errorHandler";
import type {ProviderLink,ProviderPayment} from "./payment.rules";

export function requireRazorpay() {
  if(!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET)throw new AppError(503,"Payment checkout is unavailable.","PAYMENTS_UNAVAILABLE");
}

async function request<T>(path:string,body?:object):Promise<T> {
  requireRazorpay();
  let response:Response;
  try{
    response=await fetch("https://api.razorpay.com/v1"+path,{
      method:body===undefined?"GET":"POST",headers:{Authorization:"Basic "+Buffer.from(env.RAZORPAY_KEY_ID+":"+env.RAZORPAY_KEY_SECRET).toString("base64"),
        "Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)
    });
  }catch{throw new AppError(503,"Unable to reach Razorpay. Check the payment again.","PAYMENT_PROVIDER_UNAVAILABLE");}
  if(!response.ok)throw new AppError(503,"Razorpay could not complete the request. Check payment status before retrying.","PAYMENT_PROVIDER_UNAVAILABLE");
  return response.json() as Promise<T>;
}
export const findLink=async(reference:string)=> {
  const result=await request<{payment_links:ProviderLink[]}>("/payment_links?reference_id="+encodeURIComponent(reference));
  return result.payment_links.find(link=>link.reference_id===reference);
};
export const getLink=(id:string)=>request<ProviderLink>("/payment_links/"+encodeURIComponent(id));
export const getPayment=(id:string)=>request<ProviderPayment>("/payments/"+encodeURIComponent(id));
export const cancelLink=(id:string)=>request<ProviderLink>("/payment_links/"+encodeURIComponent(id)+"/cancel",{});
export const createLink=(input:{reference:string;amount:number;description:string;expiry:Date})=>request<ProviderLink>("/payment_links",{
  amount:input.amount,currency:"INR",accept_partial:false,reference_id:input.reference,description:input.description,
  expire_by:Math.floor(input.expiry.getTime()/1000),notify:{sms:false,email:false},reminder_enable:false
});
