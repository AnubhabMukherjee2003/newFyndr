import {useCallback,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import api from './api';
import {browseCache} from './browseCache';

export interface Plan {
  id:string; name:string; description:string|null; pricePaise:number; interval:'month'|'year'|'once';
  swipeLimit:number; interestLimit:number; canSeeWhoLiked:boolean; adsVisible:boolean; canRewindSwipe:boolean;
  published:boolean; popular:boolean; position:number; features?:string[];
  discount?:{name:string;pricePaise:number;expiresAt?:string}|null;
}
export interface Grant {
  id:string; planName:string; startsAt:string; expiresAt:string|null; endedAt:string|null;
  status:'active'|'expired'|'ended';
}
export interface Membership {
  current:{plan:Plan; expiresAt:string|null; startsAt:string|null;lastGrant:Grant|null};
  memberSince:string;
  history:Grant[];
  nextPage:number|null;
}
export function isActivePaidMembership(data:Membership|null,now=Date.now()){
  const current=data?.current;
  return !!current?.plan && current.plan.pricePaise>0 &&
    (!current.expiresAt || Date.parse(current.expiresAt)>now);
}

export function useMembership(preferCache=false){
  const [data,setData]=useState<Membership|null>(()=>preferCache ? browseCache.peek<Membership>('membership')??null : null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const refresh=useCallback(async(force=true)=>{
    setLoading(true);setError(false);
    if(preferCache)setData(browseCache.peek<Membership>('membership')??null);
    try{const result=await browseCache.read<Membership>('membership',()=>api.request('/api/catalog/membership'),force,30_000);setData(result);return result;}
    catch{setError(true);return null;}
    finally{setLoading(false);}
  },[preferCache]);
  useFocusEffect(useCallback(()=>{void refresh(!preferCache);},[refresh,preferCache]));
  return {data,loading,error,refresh,setData};
}
