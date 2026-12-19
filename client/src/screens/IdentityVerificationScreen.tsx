import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Linking,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import Screen from '../components/Screen';
import {ToolButton} from '../components/BrowseControls';
import {Action,Spinner,form} from '../components/MatchingForm';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import api,{User} from '../services/api';

type Status=NonNullable<User['identityVerificationStatus']>;
const labels:Record<Status,string>={NOT_STARTED:'Not started',PENDING:'Pending',VERIFIED:'Verified',FAILED:'Failed',EXPIRED:'Expired'};

export default function IdentityVerificationScreen({navigation,route}:NativeStackScreenProps<RootStackParamList,'IdentityVerificationScreen'>){
  const [status,setStatus]=useState<Status>();
  const [verifiedAt,setVerifiedAt]=useState<string|null>(null);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  const [sessionUrl,setSessionUrl]=useState<string|null>(null);
  const statusRef=useRef<Status|undefined>(undefined);
  const lock=useRef(false);
  const active=useRef(false);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const apply=useCallback((result:{status:Status;verifiedAt?:string|null})=>{
    if(!mounted.current)return;
    statusRef.current=result.status;
    setStatus(result.status);setVerifiedAt(result.verifiedAt??null);
    if(result.status!=='PENDING')setSessionUrl(null);
  },[]);
  const load=useCallback(async(provider=false)=>{
    if(lock.current)return;
    lock.current=true;setWorking(true);setError('');
    try{
      const stored=await api.getIdentityVerificationStatus(provider);
      apply(stored);
      if(!provider && stored.status==='PENDING')apply(await api.getIdentityVerificationStatus(true));
      await api.refreshUser(true);
    }catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Could not check your verification.');}
    finally{lock.current=false;if(mounted.current)setWorking(false);}
  },[apply]);
  useFocusEffect(useCallback(()=>{active.current=true;void load();return()=>{active.current=false;};},[load,route.params?.returnedAt]));
  useEffect(()=>{
    let previous=AppState.currentState;
    const sub=AppState.addEventListener('change',next=>{
      if(next==='active' && previous!=='active' && active.current && statusRef.current==='PENDING')void load(true);
      previous=next;
    });
    return()=>sub.remove();
  },[load]);

  async function open(url:string){
    try{if(!/^https:\/\//i.test(url))throw Error('Invalid verification link.');await Linking.openURL(url);}
    catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Could not open DigiLocker.');}
  }
  async function start(){
    if(lock.current)return;
    lock.current=true;setWorking(true);setError('');
    try{
      const session=await api.startIdentityVerification();
      apply(session);setSessionUrl(session.redirectUrl);
      await open(session.redirectUrl);
    }catch(e){
      if(mounted.current)setError(e instanceof Error?e.message:'Could not start verification.');
      try{apply(await api.getIdentityVerificationStatus());}catch{}
    }finally{lock.current=false;if(mounted.current)setWorking(false);}
  }

  return <Screen scroll contentContainerStyle={styles.page}>
    <View style={styles.header}><ToolButton icon="arrow-left" label="Back" onPress={()=>navigation.goBack()}/>
      <Text style={[form.title,styles.title]}>Identity verification</Text><View style={{width:48}}/></View>
    <View style={[styles.card,status==='VERIFIED' && styles.verifiedCard]}>
      <Icon name={status==='VERIFIED'?'check-decagram':'shield-account-outline'} color={status==='VERIFIED'?'#80E1B5':'#D2A5FF'} size={52}/>
      <Text accessibilityRole="header" style={[form.title,status==='VERIFIED'&&styles.verifiedTitle]}>{status==='VERIFIED'?'Identity verified':status?labels[status]:'Checking status'}</Text>
      {status==='VERIFIED'?<Text style={form.body}>Verified via DigiLocker{verifiedAt?' on '+new Date(verifiedAt).toLocaleDateString():''}.</Text>:
        <Text style={form.body}>Verify your identity using Aadhaar consent through Cashfree DigiLocker. Match stores your verification status.</Text>}
    </View>
    {!!error && <Text accessibilityRole="alert" style={form.error}>{error}</Text>}
    {working ? <Spinner label="Checking verification…"/> : !status ? <Action title="Try again" onPress={()=>load()}/> :
      status==='PENDING' ? <>
        <Text style={form.body}>Complete the verification in DigiLocker, then return to Match to check the status.</Text>
        {sessionUrl && <Action title="Continue in DigiLocker" onPress={()=>open(sessionUrl)}/>}
        <Action title="Check verification status" onPress={()=>load(true)}/>
      </> : status!=='VERIFIED' ? <Action title={status==='NOT_STARTED'?'Verify identity':'Try verification again'} active onPress={start}/> : null}
  </Screen>;
}

const styles=StyleSheet.create({
  page:{padding:20,gap:16},header:{flexDirection:'row',alignItems:'center'},title:{flex:1,textAlign:'center',fontSize:19},
  verifiedCard:{borderColor:"#65C69A",backgroundColor:"#18352C"},verifiedTitle:{color:"#90E2BD"},
  card:{borderWidth:1,borderColor:'#49365D',backgroundColor:'#251B37',borderRadius:22,padding:24,gap:14,alignItems:'center'},
});
