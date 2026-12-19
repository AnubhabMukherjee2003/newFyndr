import {useCallback,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import api from './api';

export interface Plan {
  id:string; name:string; description:string; pricePaise:number; interval:'month'|'year'|'once';
  popular:boolean; features:string[];
  discount?:{name:string;pricePaise:number;expiresAt:string}|null;
}
export interface Grant {
  id:string; planName:string; startsAt:string; expiresAt:string; endedAt:string|null;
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
  const [revision,setRevision]=useState(0);
  useFocusEffect(useCallback(()=>{
    let active=true;
    setLoading(true);setError(false);
    api.request<Membership>('/api/catalog/membership').then(result=>{if(active)setData(result);})
      .catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[revision]));
  const refresh=()=>setRevision(n=>n+1);
  return {data,loading,error,refresh};
}
