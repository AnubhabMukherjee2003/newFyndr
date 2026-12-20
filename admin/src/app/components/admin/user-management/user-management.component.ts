import {Component, computed, effect, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {DatePipe} from '@angular/common';
import {HttpClient} from '@angular/common/http';
import {TableComponent} from '../shared/table/table.component';
import {Column} from '../shared/table/column.model';
import {API_BASE_URL} from '../../../api-config.generated';
import {AdminConfigurationService,RoleSchemaRecord} from '../../../services/admin-configuration.service';

interface Plan {id:string;name:string;published:boolean;interval:'month'|'year'|'once'}
interface Membership {plan:Plan;expiresAt:string|null;lastGrant:Grant|null}
interface Grant {id:string;planName:string;startsAt:string;expiresAt:string|null;endedAt:string|null;cancelledAt:string|null;status:string}
interface Member {id:string; name:string; email:string; roleSchema:{roleName:string}|null; isActive:boolean; adminVerified:boolean; createdAt:string;membership:Membership}
@Component({selector:'app-user-management',templateUrl:'./user-management.component.html',imports:[TableComponent,FormsModule,DatePipe]})
export class UserManagementComponent {
  private http=inject(HttpClient);
  private url=API_BASE_URL+'/admin/operations/members';
  roles=signal<RoleSchemaRecord[]>([]);
  private config=inject(AdminConfigurationService);
  page=signal(1); total=signal(0); revision=signal(0);
  searchTerm=signal(''); roleFilter=signal(''); users=signal<Member[]>([]);
  state=signal(''); actionError=signal(''); busy=signal(false);
  showAddUserModal=signal(false);
  newUserName=signal(''); newUserEmail=signal(''); newUserRole=signal(''); password=signal('');
  newUserError=signal('');
  planOptions=signal<Plan[]>([]); planFilter=signal('');
  selected=signal<Member|null>(null); detail=signal<{current:Membership;history:Grant[];nextPage:number|null}|null>(null);
  planId='free'; expiry=''; membershipError=signal(''); membershipLoading=signal(false);
  rows=computed(()=>this.users().map(m=>({...m,role:m.roleSchema?.roleName || 'Unassigned',
    planName:m.membership.plan.name, expiryLabel:m.membership.expiresAt?new Date(m.membership.expiresAt).toLocaleDateString():'No expiry',
    status:m.isActive?'Active':'Inactive',verified:m.adminVerified?'Reviewed':'Unreviewed'})));
  columns:Column[]=[
    {header:'Member',field:'name',type:'text'},{header:'Email',field:'email',type:'text'},
    {header:'Role',field:'role',type:'text'},{header:'Status',field:'status',type:'status-badge'},
    {header:'Admin review',field:'verified',type:'text'},{header:'Created',field:'createdAt',type:'date'},
    {header:'Plan',field:'planName',type:'text'},{header:'Expiry',field:'expiryLabel',type:'text'},
    {header:'Actions',field:'id',type:'text',actions:[
      {label:()=>'Manage membership',action:'membership',icon:'♛',class:'text-indigo-700'},
      {label:(m:Member)=>m.isActive?'Deactivate':'Activate',action:'active',icon:'⏻',class:'text-indigo-700'},
      {label:(m:Member)=>m.adminVerified?'Clear admin review':'Mark reviewed',action:'review',icon:'✓',class:'text-blue-700'},
      {label:()=>'Delete member permanently',action:'delete',icon:'×',class:'text-red-700'}]}];
  constructor(){
    this.config.listRoles(true).subscribe({next:r=>this.roles.set(r),error:()=>this.actionError.set('Could not load role choices.')});
    this.http.get<Plan[]>(API_BASE_URL+"/admin/catalog/plans").subscribe({next:p=>this.planOptions.set(p),error:()=>this.actionError.set("Could not load plan choices.")});
    effect(cleanup=>{
      this.revision();
      const roleId=this.roleFilter(),page=this.page();
      const planId=this.planFilter();
      const params={page,search:this.searchTerm(),...(roleId?{roleId}:{}),...(planId?{planId}:{})};
      this.state.set('Loading members…');this.users.set([]);
      const sub=this.http.get<{items:Member[];total:number}>(this.url,{params}).subscribe({
        next:r=>{this.total.set(r.total);if(page>1&&!r.items.length){this.page.set(Math.max(1,Math.ceil(r.total/50)));return;}
          this.users.set(r.items);this.state.set(r.total?'':'No members match these filters.');},
        error:()=>{this.state.set('Could not load members.');this.total.set(0);}
      });
      cleanup(()=>sub.unsubscribe());
    });
  }
  onSearch(e:Event){this.page.set(1);this.searchTerm.set((e.target as HTMLInputElement).value);}
  onRoleChange(e:Event){this.page.set(1);this.roleFilter.set((e.target as HTMLSelectElement).value);}
  openAddUserModal(){this.newUserName.set('');this.newUserEmail.set('');this.newUserRole.set('');this.password.set('');this.newUserError.set('');this.showAddUserModal.set(true);}
  closeAddUserModal(){this.password.set('');this.showAddUserModal.set(false);}
  saveNewUser(){
    if(this.busy())return;
    if(!this.newUserName().trim() || !this.newUserEmail().trim() || this.password().length<8){this.newUserError.set('Enter a name, email and password of at least 8 characters.');return;}
    this.busy.set(true);
    this.http.post(this.url,{name:this.newUserName().trim(),email:this.newUserEmail().trim(),password:this.password(),roleSchemaId:this.newUserRole()||null}).subscribe({
      next:()=>{this.closeAddUserModal();this.busy.set(false);this.page.set(1);this.revision.update(n=>n+1);},
      error:e=>{this.busy.set(false);this.newUserError.set(e.error?.details?.[0]?.message||e.error?.error||'Could not create member.');}
    });
  }
  onPlanChange(e:Event){this.page.set(1);this.planFilter.set((e.target as HTMLSelectElement).value);}
  openMembership(member:Member){
    this.selected.set(member);this.detail.set(null);this.planId=member.membership.plan.id;this.expiry='';
    this.membershipError.set('');this.loadMembership(1);
  }
  loadMembership(page:number){
    const m=this.selected();if(!m)return;
    this.membershipLoading.set(true);
    this.http.get<{current:Membership;history:Grant[];nextPage:number|null}>(this.url+'/'+encodeURIComponent(m.id)+'/membership',{params:{page}}).subscribe({
      next:d=>{if(this.selected()?.id!==m.id)return;const previous=this.detail();
        this.detail.set(page===1?d:{...d,history:[...(previous?.history??[]),...d.history]});
        if(page===1){this.planId=d.current.plan.id;const expiry=d.current.expiresAt;
          this.expiry=expiry?this.localDateTime(expiry):'';}
        this.membershipLoading.set(false);},
      error:()=>{this.membershipLoading.set(false);this.membershipError.set('Could not load membership.');}
    });
  }
  private localDateTime(value:string){const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
  saveMembership(){
    const m=this.selected();if(!m||this.busy()||this.membershipLoading())return;
    const requiresExpiry=this.planOptions().find(p=>p.id===this.planId)?.interval!=='once'&&this.planId!=='free';
    const date=this.planId==='free'||(!requiresExpiry&&!this.expiry)?null:new Date(this.expiry);
    if(requiresExpiry&&!this.expiry){this.membershipError.set('Choose an expiry date.');return;}
    if(date&&(!Number.isFinite(date.getTime())||date.getTime()<=Date.now())){this.membershipError.set('Choose a future expiry date.');return;}
    this.busy.set(true);this.membershipError.set('');
    this.http.put(this.url+'/'+encodeURIComponent(m.id)+'/membership',{planId:this.planId,expiresAt:date?.toISOString()??null}).subscribe({
      next:()=>{this.busy.set(false);this.revision.update(n=>n+1);this.loadMembership(1);},
      error:e=>{this.busy.set(false);this.membershipError.set(e.error?.error||'Could not assign plan.');}
    });
  }
  planNeedsExpiry(){return this.planId!=='free'&&this.planOptions().find(p=>p.id===this.planId)?.interval!=='once';}
  handleUserAction({action,item}:{action:string;item:Member}){
    if(this.busy())return;
    if(action==='membership'){this.openMembership(item);return;}
    const url=this.url+'/'+encodeURIComponent(item.id);
    const verb=action==='delete'?'Permanently delete':action==='active'?(item.isActive?'Deactivate':'Activate'):(item.adminVerified?'Clear admin review for':'Mark reviewed');
    if(!window.confirm(verb+' '+item.email+'?'))return;
    const req=action==='delete'?this.http.delete(url):this.http.patch(url,action==='active'?{isActive:!item.isActive}:{adminVerified:!item.adminVerified});
    this.busy.set(true);this.actionError.set('');
    req.subscribe({next:()=>{this.busy.set(false);this.revision.update(n=>n+1);},
      error:e=>{this.busy.set(false);this.actionError.set(e.error?.error||'Member update failed.');}});
  }
}
