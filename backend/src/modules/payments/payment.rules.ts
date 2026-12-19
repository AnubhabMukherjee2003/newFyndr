import {createHmac,timingSafeEqual} from "node:crypto";

export function verifyWebhook(raw:Buffer,signature:string,secret:string) {
  if(!/^[a-f0-9]{64}$/i.test(signature))return false;
  const expected=createHmac("sha256",secret).update(raw).digest();
  return timingSafeEqual(expected,Buffer.from(signature,"hex"));
}

export type ProviderLink = {
  id:string; reference_id:string; amount:number; amount_paid:number; currency:string; status:string;
  short_url:string; payments:null|{payment_id:string;plink_id:string;amount:number;status:string}[];
};

export type ProviderPayment={id:string;amount:number;currency:string;status:string;captured:boolean;amount_refunded:number};
export function confirmedCapture(payment:ProviderPayment,id:string,amount:number) {
  return payment.id===id && payment.amount===amount && payment.currency==="INR" &&
    payment.status==="captured" && payment.captured===true && payment.amount_refunded===0;
}

export function capturedPayment(link:ProviderLink,reference:string,amount:number) {
  if(link.reference_id!==reference || link.currency!=="INR" || link.amount!==amount ||
    link.status!=="paid" || link.amount_paid!==amount || !Array.isArray(link.payments))return null;
  const captured=link.payments.filter(p=>p.status==="captured"&&p.plink_id===link.id&&p.amount===amount);
  return captured.length===1 && /^pay_[A-Za-z0-9]+$/.test(captured[0].payment_id)?captured[0].payment_id:null;
}
