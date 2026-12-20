import api,{HttpError} from './api';
import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {browseCache} from './browseCache';

const codes = new Set(['SWIPE_LIMIT','INTEREST_LIMIT','REWIND_NOT_INCLUDED','LIKES_NOT_INCLUDED']);

export function isPlanRestriction(error:unknown):boolean {
  if(!(error instanceof HttpError))return false;
  if(error.code && codes.has(error.code))return true;
  return (error.status===429 && /^Daily (swipe|interest) limit reached/i.test(error.message)) ||
    (error.status===403 && /^(Swipe rewind|See who liked you) is not included in your plan/i.test(error.message));
}

export interface Entitlements {
  planId:string;planName:string;swipesRemaining:number|null;interestsRemaining:number|null;matchesRemaining?:number|null;
  canSeeWhoLiked:boolean;canRewindSwipe:boolean;resetAt:string;
}
export type DailyLimit = 'swipes'|'interests'|'matches';

function currentUsage(usage:Entitlements|null|undefined, now=Date.now()) {
  return usage && Date.parse(usage.resetAt)>now ? usage : null;
}

export function dailyLimitReached(usage:Entitlements|null,now=Date.now()):DailyLimit|null {
  const current=currentUsage(usage,now);
  if(current?.swipesRemaining===0)return 'swipes';
  if(current?.interestsRemaining===0)return 'interests';
  if(current?.matchesRemaining===0)return 'matches';
  return null;
}

export function dailyLimitError(error:unknown):DailyLimit|null {
  if(!(error instanceof HttpError))return null;
  if(error.code==='SWIPE_LIMIT' || (error.status===429 && /^Daily swipe limit reached/i.test(error.message)))return 'swipes';
  if(error.code==='INTEREST_LIMIT' || (error.status===429 && /^Daily interest limit reached/i.test(error.message)))return 'interests';
  return null;
}

export function isFreeUsage(usage:Entitlements|null) {
  return usage?.planId==='free';
}

export function dailyResetLabel(usage:Entitlements) {
  return new Date(usage.resetAt).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
}

export function usePlanUsage(enabled=true,changeVersion=0){
  const [usage,setUsage]=useState<Entitlements|null>(()=>enabled?currentUsage(browseCache.peek<Entitlements>('entitlements')):null);
  const [loading,setLoading]=useState(enabled&&!currentUsage(browseCache.peek<Entitlements>('entitlements')));
  const active=useRef(false);
  const version=useRef(0);
  const refresh=useCallback(async()=>{
    if(!active.current)return;
    const request=++version.current;
    setLoading(true);
    try {
      const data=await browseCache.read<Entitlements>('entitlements',()=>api.request('/api/catalog/entitlements'),true);
      if(active.current && request===version.current)setUsage(currentUsage(data));
    } catch {
      if(active.current && request===version.current)setUsage(null);
    } finally {
      if(active.current && request===version.current)setLoading(false);
    }
  },[]);
  useFocusEffect(useCallback(()=>{
    if(!enabled){setUsage(null);setLoading(false);return;}
    active.current=true;
    setUsage(currentUsage(browseCache.peek<Entitlements>('entitlements')));
    void refresh();
    const subscription=AppState.addEventListener('change', state=>{if(state==='active')void refresh();});
    return()=>{active.current=false;version.current++;subscription.remove();};
  },[enabled,refresh,changeVersion]));

  useEffect(()=>{
    if(!enabled || !usage)return;
    const delay=Date.parse(usage.resetAt)-Date.now();
    if(!Number.isFinite(delay) || delay<=0)return;
    const timer=setTimeout(()=>{
      setUsage(null);
      browseCache.invalidate('entitlements');
      void refresh();
    },delay+100);
    return()=>clearTimeout(timer);
  },[enabled,usage?.resetAt,refresh]);

  function recordSwipe(action:'like'|'pass'|'super-like',counted=true,matched=false){
    version.current++;
    if(!counted || !currentUsage(usage)){
      void refresh();
      return;
    }
    setLoading(false);
    setUsage(current=>{
      const valid=currentUsage(current);
      return valid?{...valid,swipesRemaining:valid.swipesRemaining===null?null:Math.max(0,valid.swipesRemaining-1),
        interestsRemaining:valid.interestsRemaining===null||action==='pass'?valid.interestsRemaining:Math.max(0,valid.interestsRemaining-1),
        matchesRemaining:valid.matchesRemaining==null||!matched?valid.matchesRemaining:Math.max(0,valid.matchesRemaining-1)}:null;
    });
  }

  function recordLimit(error:unknown) {
    const limit=dailyLimitError(error);
    if(!limit)return false;
    version.current++;
    setUsage(current=>{
      const valid=currentUsage(current);
      if(!valid)return null;
      return limit==='swipes'?{...valid,swipesRemaining:0}:{...valid,interestsRemaining:0};
    });
    browseCache.invalidate('entitlements');
    void refresh();
    return true;
  }

  return {usage:currentUsage(usage),loading,recordSwipe,recordLimit,refresh};
}
