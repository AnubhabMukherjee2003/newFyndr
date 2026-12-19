import {Linking} from 'react-native';
import api from './api';
import type {Membership} from './membership';

export interface Payment {
  id:string; planId:string; planName:string; interval:string; amountPaise:number;
  status:'pending'|'paid'|'expired'|'cancelled'|'refunded'; checkoutUrl:string|null;
  createdAt:string; expiresAt:string; paidAt:string|null; providerPaymentId:string|null;
}
export interface PaymentPage {items:Payment[];pending:Payment|null;nextPage:number|null}
export interface PaymentResult {payment:Payment;membership:Membership}
const path='/api/catalog/payments';
export const payments={
  list:(page=1)=>api.request<PaymentPage>(path+'?page='+page),
  create:(planId:string,expectedAmountPaise:number)=>api.request<Payment>(path,{method:'POST',body:JSON.stringify({planId,expectedAmountPaise})}),
  verify:(id:string)=>api.request<PaymentResult>(path+'/'+encodeURIComponent(id)+'/verify',{method:'POST'}),
  cancel:(id:string)=>api.request<PaymentResult>(path+'/'+encodeURIComponent(id)+'/cancel',{method:'POST'}),
};
export async function openCheckout(payment:Payment){
  if(!payment.checkoutUrl || !/^https:\/\/(?:[a-z0-9-]+\.)*(?:rzp\.io|razorpay\.com)\//i.test(payment.checkoutUrl))
    throw Error('Checkout link is unavailable. Try opening it again.');
  await Linking.openURL(payment.checkoutUrl);
}
