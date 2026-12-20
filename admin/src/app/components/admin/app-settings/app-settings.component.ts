import {Component,inject,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {FormsModule} from '@angular/forms';
import {CurrencyPipe,DatePipe} from '@angular/common';
import {API_BASE_URL} from '../../../api-config.generated';

interface Plan {
  id:string; name:string; description:string; pricePaise:number; interval:'month'|'year'|'once';
  features:string[]; swipeLimit:number; interestLimit:number; matchLimit:number; canSeeWhoLiked:boolean; adsVisible:boolean; canRewindSwipe:boolean;
  published:boolean; popular:boolean; position:number;
}
interface Discount {id:string;planId:string;name:string;kind:'percent'|'fixed';value:number;startsAt:string;expiresAt:string;enabled:boolean}
const empty = ():Plan=>({id:'',name:'',description:'',pricePaise:0,interval:'month',features:[],swipeLimit:-1,interestLimit:-1,matchLimit:-1,canSeeWhoLiked:false,adsVisible:true,canRewindSwipe:false,published:false,popular:false,position:0});
@Component({selector:'app-settings',imports:[FormsModule,CurrencyPipe,DatePipe],templateUrl:'./app-settings.component.html',
 styles:[`
  :host{display:block;max-width:64rem}h1{font-size:1.8rem;font-weight:700}h2{font-size:1.25rem;font-weight:650}
  section{background:white;border:1px solid #e1e4ec;border-radius:12px;padding:1.5rem;margin-top:1.25rem}
  p{color:#526072;margin:.5rem 0}label{display:grid;gap:.35rem;font-size:.9rem}
  input,textarea,select{border:1px solid #bfc7d4;border-radius:6px;padding:.5rem .7rem;width:100%}
  input[type=checkbox]{width:auto}button{border:1px solid #c5cad7;border-radius:7px;padding:.5rem .85rem;background:white}
  button.primary{background:#4f46e5;color:white;border-color:#4f46e5}button:disabled{opacity:.5}
  .actions,.line{display:flex;align-items:center;gap:1rem;flex-wrap:wrap}.line{justify-content:space-between}
  article{border-top:1px solid #e1e4ec;padding:1rem 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1rem}
  form{display:grid;gap:1rem;margin-top:1rem}label.check{display:flex;align-items:center;gap:.5rem}
 `]})
export class AppSettingsComponent {
  private http=inject(HttpClient);
  private base=API_BASE_URL+'/admin/catalog';
  minimum:number|null=null;
  policyReady=signal(false); policyBusy=signal(false); policyMessage=signal('');
  plans=signal<Plan[]>([]); catalogReady=signal(false); busy=signal(false); message=signal('');
  draft:Plan=empty(); editing=signal(false); rupees:number|null=0; featureText='';
  discounts=signal<Discount[]>([]); discountsReady=signal(false); discountBusy=signal(false); discountEditing=signal(false); discountMessage=signal('');
  discount:Discount={id:'',planId:'',name:'',kind:'percent',value:0,startsAt:'',expiresAt:'',enabled:false};
  discountValue:number|null=0;
  constructor(){this.loadPolicy();this.loadPlans();this.loadDiscounts();}
  loadDiscounts(){this.http.get<Discount[]>(this.base+'/discounts').subscribe({
    next:d=>{this.discounts.set(d);this.discountsReady.set(true);},
    error:()=>{this.discountsReady.set(false);this.discountMessage.set('Could not load discounts.');}
  });}
  private localTime(value:string){const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
  editDiscount(d?:Discount){
    this.discount=d?{...d,startsAt:this.localTime(d.startsAt),expiresAt:this.localTime(d.expiresAt)}:{id:'',planId:'',name:'',kind:'percent',value:0,startsAt:this.localTime(new Date().toISOString()),expiresAt:'',enabled:false};
    this.discountValue=d?(d.kind==='fixed'?d.value/100:d.value):0;
    this.discountEditing.set(true);this.discountMessage.set('');
  }
  planName(id:string){return this.plans().find(p=>p.id===id)?.name??id;}
  discountState(d:Discount){return !d.enabled?'Disabled':Date.parse(d.expiresAt)<=Date.now()?'Expired':Date.parse(d.startsAt)>Date.now()?'Scheduled':'Active';}
  saveDiscount(){
    if(this.discountBusy()||this.discountValue===null)return;
    const {id,startsAt,expiresAt,...fields}=this.discount;
    const start=new Date(startsAt),end=new Date(expiresAt);
    if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start){this.discountMessage.set('Choose a valid start and a later expiry.');return;}
    const payload={...fields,value:fields.kind==='fixed'?Math.round(this.discountValue*100):this.discountValue,startsAt:start.toISOString(),expiresAt:end.toISOString()};
    const req=id?this.http.put(this.base+'/discounts/'+encodeURIComponent(id),payload):this.http.post(this.base+'/discounts',payload);
    this.discountBusy.set(true);req.subscribe({next:()=>{this.discountBusy.set(false);this.discountEditing.set(false);this.discountMessage.set('Discount saved.');this.loadDiscounts();},
      error:e=>{this.discountBusy.set(false);this.discountMessage.set(e.error?.details?.[0]?.message||e.error?.error||'Could not save discount.');}});
  }
  loadPolicy(){this.policyMessage.set('Loading policy…');this.http.get<{minExperience:number|null}>(this.base+'/discover-policy').subscribe({
    next:p=>{this.minimum=p.minExperience;this.policyReady.set(true);this.policyMessage.set('');},
    error:()=>this.policyMessage.set('Could not load the Discover policy.')});}
  savePolicy(){this.policyBusy.set(true);this.policyMessage.set('');
    this.http.put(this.base+'/discover-policy',{minExperience:this.minimum}).subscribe({
      next:()=>{this.policyBusy.set(false);this.policyMessage.set('Discover minimum saved.');},
      error:()=>{this.policyBusy.set(false);this.policyMessage.set('Could not save the Discover minimum.');}});}
  loadPlans(){this.http.get<Plan[]>(this.base+'/plans').subscribe({
    next:p=>{this.plans.set(p);this.catalogReady.set(true);},
    error:()=>{this.catalogReady.set(false);this.message.set('Could not load plans.');}});}
  edit(plan=empty()){this.draft={...plan,matchLimit:plan.matchLimit??-1};this.rupees=plan.pricePaise/100;this.featureText=plan.features.join('\n');this.editing.set(true);this.message.set('');}
  savePlan(){
    if(this.busy()||this.rupees===null)return;
    if(!Number.isFinite(this.rupees)||this.rupees<0||!Number.isInteger(this.draft.swipeLimit)||this.draft.swipeLimit < -1||!Number.isInteger(this.draft.interestLimit)||this.draft.interestLimit < -1||!Number.isInteger(this.draft.matchLimit)||this.draft.matchLimit < -1){this.message.set('Enter a valid price and limits. Limits must be -1 or greater.');return;}
    if(this.draft.id==='free'&&(this.rupees!==0||!this.draft.published)){this.message.set('The Free plan must stay published at ₹0.');return;}
    const {id,...fields}=this.draft;
    const payload={...fields,swipeLimit:this.rupees>0?-1:fields.swipeLimit,matchLimit:this.rupees>0?-1:fields.matchLimit,pricePaise:Math.round(this.rupees*100),features:this.featureText.split('\n').map(f=>f.trim()).filter(Boolean)};
    const req=id?this.http.put(this.base+'/plans/'+encodeURIComponent(id),payload):this.http.post(this.base+'/plans',payload);
    this.busy.set(true);req.subscribe({next:()=>{this.busy.set(false);this.editing.set(false);this.message.set('Plan saved.');this.loadPlans();},
      error:e=>{this.busy.set(false);this.message.set(e.error?.details?.[0]?.message||e.error?.error||'Could not save the plan.');}});
  }
}
