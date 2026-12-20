import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ResolverService } from '../../../services/resolver.service';
import { RichTextEditorComponent,type RichTextValue } from './rich-text-editor.component';
import type {JSONContent} from '@tiptap/core';

type PolicySlug = 'terms' | 'privacy' | 'auth-notice';
interface PageState {content:string; richContent?:JSONContent; updatedAt:string|null; loading:boolean; loaded:boolean; error:string}
export interface Faq {
  id:number;
  question:string;
  answer:string;
  richContent?:JSONContent;
  displayOrder:number;
}
const initialPage = ():PageState => ({content:'',updatedAt:null,loading:true,loaded:false,error:''});
const errorMessage = (error:any,fallback:string) =>
  typeof error?.error?.error === 'string' ? error.error.error : fallback;

@Component({
  selector:'app-cms',
  templateUrl:'./cms.component.html',
  changeDetection:ChangeDetectionStrategy.OnPush,
  imports:[CommonModule,RichTextEditorComponent],
})
export class CmsComponent implements OnInit {
  private resolver=inject(ResolverService);
  readonly policies: {slug:PolicySlug; label:string}[] = [
    {slug:'terms',label:'Terms of Service'},
    {slug:'privacy',label:'Privacy Policy'},
    {slug:'auth-notice',label:'Sign-in & sign-up notice'},
  ];
  activeTab=signal<'terms'|'faq'>('terms');
  selectedPolicy=signal<PolicySlug>('terms');
  pages=signal<Record<PolicySlug,PageState>>({
    terms:initialPage(),privacy:initialPage(),'auth-notice':initialPage(),
  });
  currentPage=computed(()=>this.pages()[this.selectedPolicy()]);
  savingPolicy=signal(false);
  policySuccess=signal('');
  policyError=signal('');

  faqs=signal<Faq[]>([]);
  faqsLoading=signal(true);
  faqsLoaded=signal(false);
  faqListError=signal('');
  openFaqId=signal<number|null>(null);
  showFaqModal=signal(false);
  editingFaq=signal<Faq|null>(null);
  deletingFaq=signal<number|null>(null);
  savingFaq=signal(false);
  faqFormError=signal('');
  faqSuccess=signal('');
  faqFormData=signal<{question:string;answer:string;richContent?:JSONContent;displayOrder:number}>({question:'',answer:'',displayOrder:1});

  ngOnInit() {
    this.policies.forEach(policy=>this.loadPage(policy.slug));
    this.loadFaqs();
  }

  private patchPage(slug:PolicySlug,patch:Partial<PageState>) {
    this.pages.update(pages=>({...pages,[slug]:{...pages[slug],...patch}}));
  }
  loadPage(slug:PolicySlug) {
    this.patchPage(slug,{loading:true,error:''});
    this.resolver.getCmsPage(slug).subscribe({
      next:data=>this.patchPage(slug,{content:data.content,richContent:data.richContent,updatedAt:data.updatedAt,loading:false,loaded:true,error:''}),
      error:err=>this.patchPage(slug,{loading:false,loaded:false,error:errorMessage(err,'Unable to load this page. Try again.')}),
    });
  }
  selectPolicy(slug:PolicySlug) {
    this.selectedPolicy.set(slug);
    this.policySuccess.set('');
    this.policyError.set('');
  }
  changeContent(value:RichTextValue) {
    this.patchPage(this.selectedPolicy(),{content:value.plain,richContent:value.richContent});
    this.policySuccess.set('');
    this.policyError.set('');
  }
  savePolicy() {
    const slug=this.selectedPolicy(), page=this.currentPage();
    const content=page.content.trim();
    if (!page.loaded || page.loading || this.savingPolicy() || !content || content.length>(slug==='auth-notice'?300:20000)) return;
    this.savingPolicy.set(true);
    this.policySuccess.set('');
    this.policyError.set('');
    this.resolver.updateCmsPage(slug,{content,richContent:page.richContent}).subscribe({
      next:()=>{
        this.savingPolicy.set(false);
        this.policySuccess.set('Published. Members can now read the updated text.');
        this.loadPage(slug);
      },
      error:err=>{
        this.savingPolicy.set(false);
        this.policyError.set(errorMessage(err,'Unable to publish. Please try again.'));
      },
    });
  }

  loadFaqs() {
    this.faqsLoading.set(true);
    this.faqListError.set('');
    this.resolver.getFaqs().subscribe({
      next:data=>{this.faqs.set(data);this.faqsLoaded.set(true);this.faqsLoading.set(false);},
      error:err=>{this.faqsLoading.set(false);this.faqsLoaded.set(false);this.faqListError.set(errorMessage(err,'Unable to load FAQs. Try again.'));},
    });
  }
  toggleFaq(id:number) {this.openFaqId.update(current=>current===id?null:id);}
  openAddFaqModal() {
    this.editingFaq.set(null);
    this.faqFormData.set({question:'',answer:'',displayOrder:Math.max(0,...this.faqs().map(f=>f.displayOrder))+1});
    this.faqFormError.set('');
    this.showFaqModal.set(true);
  }
  openEditFaqModal(faq:Faq) {
    this.editingFaq.set(faq);
    this.faqFormData.set({question:faq.question,answer:faq.answer,richContent:faq.richContent,displayOrder:faq.displayOrder});
    this.faqFormError.set('');
    this.showFaqModal.set(true);
  }
  closeFaqModal() {
    if(this.savingFaq())return;
    this.showFaqModal.set(false);
    this.editingFaq.set(null);
  }
  updateFaqFormData(field:'question'|'answer',value:string) {
    this.faqFormData.update(data=>({...data,[field]:value}));
  }
  changeAnswer(value:RichTextValue) {
    this.faqFormData.update(data=>({...data,answer:value.plain,richContent:value.richContent}));
  }
  changeOrder(value:string) {
    this.faqFormData.update(data=>({...data,displayOrder:Number(value)}));
  }
  saveFaq() {
    if(this.savingFaq())return;
    const form=this.faqFormData();
    const payload={question:form.question.trim(),answer:form.answer.trim(),richContent:form.richContent,displayOrder:form.displayOrder};
    if(!payload.question || !payload.answer || payload.answer.length>5000 || !Number.isSafeInteger(payload.displayOrder) || payload.displayOrder<0) {
      this.faqFormError.set('Enter a question, an answer and a valid display order.');
      return;
    }
    this.savingFaq.set(true);
    this.faqFormError.set('');
    this.faqSuccess.set('');
    const faq=this.editingFaq();
    const save=faq?this.resolver.updateFaq(faq.id,payload):this.resolver.createFaq(payload);
    save.subscribe({
      next:()=>{
        this.savingFaq.set(false);this.closeFaqModal();this.faqSuccess.set('FAQ published.');this.loadFaqs();
      },
      error:err=>{this.savingFaq.set(false);this.faqFormError.set(errorMessage(err,'Unable to save FAQ. Try again.'));},
    });
  }
  deleteFaq(id:number) {
    if(this.savingFaq())return;
    this.savingFaq.set(true);
    this.faqSuccess.set('');
    this.resolver.deleteFaq(id).subscribe({
      next:()=>{this.savingFaq.set(false);this.deletingFaq.set(null);this.faqSuccess.set('FAQ removed.');this.loadFaqs();},
      error:err=>{this.savingFaq.set(false);this.faqListError.set(errorMessage(err,'Unable to remove FAQ. Try again.'));},
    });
  }
}
