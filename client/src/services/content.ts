import api from './api';
import {browseCache} from './browseCache';
import type {RichNode} from '../components/RichContent';

export type PolicySlug = 'terms'|'privacy'|'auth-notice';
export type ContentKind = 'faq'|'terms'|'privacy';
export type ContentPage = {slug:PolicySlug;title:string;content:string;richContent?:RichNode;updatedAt:string};
export type Faq = {id:number;question:string;answer:string;richContent?:RichNode;displayOrder:number};
export const defaultAuthNotice = 'Please review our policies before continuing.';

async function read<T>(path:string) {
  const controller = new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try {return await api.request<T>(path,{signal:controller.signal});}
  finally {clearTimeout(timer);}
}
export const content = {
  page:(slug:PolicySlug,force=false)=>browseCache.read<ContentPage>('cms/'+slug,
    ()=>read<ContentPage>('/api/cms/pages/'+slug),force),
  faqs:(force=false)=>browseCache.read<Faq[]>('cms/faq',()=>read<Faq[]>('/api/faqs'),force),
};
