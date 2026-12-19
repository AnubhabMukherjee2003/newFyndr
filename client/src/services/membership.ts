import {useCallback,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import api from './api';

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
export function useMembership(){
  const [data,setData]=useState<Membership|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const refresh=useCallback(async()=>{
    setLoading(true);setError(false);
    try{const result=await api.request<Membership>('/api/catalog/membership');setData(result);return result;}
    catch{setError(true);return null;}
    finally{setLoading(false);}
  },[]);
  useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
  return {data,loading,error,refresh,setData};
}
