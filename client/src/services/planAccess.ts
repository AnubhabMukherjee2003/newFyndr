import api,{HttpError} from './api';
import {useCallback,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';

const codes = new Set(['SWIPE_LIMIT','INTEREST_LIMIT','REWIND_NOT_INCLUDED','LIKES_NOT_INCLUDED']);

export function isPlanRestriction(error:unknown):boolean {
  if(!(error instanceof HttpError))return false;
  if(error.code && codes.has(error.code))return true;
  return (error.status===429 && /^Daily (swipe|interest) limit reached/i.test(error.message)) ||
    (error.status===403 && /^(Swipe rewind|See who liked you) is not included in your plan/i.test(error.message));
}

export interface Entitlements {
  planId:string;planName:string;swipesRemaining:number|null;interestsRemaining:number|null;
  canSeeWhoLiked:boolean;canRewindSwipe:boolean;resetAt:string;
}
export function usePlanUsage(){
  const [usage,setUsage]=useState<Entitlements|null>(null);
  useFocusEffect(useCallback(()=>{
    let live=true;
    api.request<Entitlements>('/api/catalog/entitlements').then(data=>{if(live)setUsage(data);}).catch(()=>{if(live)setUsage(null);});
    return()=>{live=false;};
  },[]));
  function recordSwipe(action:'like'|'pass'|'super-like'){
    setUsage(current=>current?{...current,swipesRemaining:current.swipesRemaining===null?null:Math.max(0,current.swipesRemaining-1),
      interestsRemaining:current.interestsRemaining===null||action==='pass'?current.interestsRemaining:Math.max(0,current.interestsRemaining-1)}:null);
  }
  return {usage,recordSwipe};
}
