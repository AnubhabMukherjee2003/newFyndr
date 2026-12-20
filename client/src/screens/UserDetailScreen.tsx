import React, {useEffect, useRef, useState} from 'react';
import {Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {browseCache} from '../services/browseCache';
import {useCommunityAvailable} from '../services/capabilities';
import Screen from '../components/Screen';
import {useAppDialog} from '../components/AppDialog';
import {dailyLimitReached,isPlanRestriction,usePlanUsage} from '../services/planAccess';
import {DailyLimitNotice} from '../components/DailyLimitNotice';
import {useNotifications} from '../components/NotificationCenter';
import {Spinner, Action, form} from '../components/MatchingForm';
import MatchModal from '../components/MatchModal';
import MainHeader from '../components/MainHeader';
import api from '../services/api';
import {Linking} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {Pressable, StyleSheet} from 'react-native';
import PersonCard from '../components/PersonCard';
import {matching, message, PublicProfile} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

export default function UserDetailScreen({navigation, route}: NativeStackScreenProps<RootStackParamList, 'UserDetailScreen'>) {
  const community = useCommunityAvailable();
  const {matchingVersion}=useNotifications();
  const {usage,recordSwipe,recordLimit}=usePlanUsage(route.params.fromFeed===true,matchingVersion);
  const dailyLimit=dailyLimitReached(usage);
  const openPlans=()=>navigation.navigate('PlansScreen');
  const {showDialog,dialog}=useAppDialog();
  const [person, setPerson] = useState<PublicProfile | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [matched, setMatched] = useState(false);
  const [trust, setTrust] = useState<{linkedinUrl?: string; commitment?: string; assets?: {slot:string}[]}>();
  useEffect(() => {
    let live = true;
    setTrust(undefined);
    if (community) api.request<{linkedinUrl?:string; commitment?:string; assets?:{slot:string}[]}>('/api/media/profile/' + encodeURIComponent(route.params.personId))
      .then(info => {if (live) setTrust(info);}).catch(() => {});
    return () => {live = false;};
  }, [community, route.params.personId]);
  const lock = useRef(false);
  async function respond(action: 'like' | 'pass' | 'super-like') {
    if (!person || !route.params.fromFeed || lock.current || dailyLimit==='swipes' || (dailyLimit==='interests' && action!=='pass')) return;
    lock.current = true; setSending(true); setError('');
    try {
      const result = await matching.interact(action, person.id);
      if (!navigation.isFocused()) return;
      recordSwipe(action,result.counted!==false,!!result.matched);
      if (action !== 'pass' && result.matched) setMatched(true);
      else if(result.pendingMatch)showDialog('Match pending','Both likes are saved. Your match will appear when daily match allowance is available.',[{text:'OK',onPress:()=>navigation.goBack()}]);
      else navigation.goBack();
    } catch (e) {
      if(recordLimit(e)){if(!usage)setError(message(e));}
      else if(isPlanRestriction(e))showDialog('Membership limit',message(e),[{text:'Later',style:'cancel'},{text:'View plans',onPress:openPlans}]);
      else setError(message(e));
      lock.current = false;
    }
    finally {setSending(false);}
  }
  useEffect(() => {
    let live = true;
    setPerson(browseCache.peek<PublicProfile>('person/' + route.params.personId) ?? null);
    setError('');
    matching.publicProfile(route.params.personId).then(p => {if (live) setPerson(p);}).catch(e => {if (live) setError(message(e));});
    return () => {live = false;};
  }, [route.params.personId, attempt]);
  return <Screen scroll contentContainerStyle={form.page}>
    <MainHeader showBack onBackPress={()=>navigation.goBack()} style={{paddingHorizontal:0}}/>
    {person ? <>
      <PersonCard person={person} role={person.roleSchema} details availability={trust?.commitment} score={route.params.score}
        tier={route.params.matchTier} coverage={route.params.coverage}>
        {trust?.linkedinUrl && /^https:\/\/([a-z0-9-]+\.)*linkedin\.com\//i.test(trust.linkedinUrl) && <Pressable accessibilityRole="link" accessibilityLabel="Open LinkedIn profile"
          style={s.linkedin} onPress={()=>Linking.openURL(trust.linkedinUrl!).catch(()=>setError('Unable to open LinkedIn.'))}>
          <Icon name="linkedin" color="#7BBEFF" size={24}/><Text style={form.label}>LinkedIn</Text>
        </Pressable>}
      </PersonCard>
      {community && trust?.assets?.some(asset=>asset.slot==='intro') && <Action title="Watch introduction" onPress={()=>navigation.navigate('SavedIntroVideoScreen',{personId:person.id})}/>}
      {community && <Action title="Trust profile & documents" onPress={()=>navigation.navigate('TrustProfile',{personId:person.id})}/>}
      {route.params.fromFeed && <>
        <DailyLimitNotice usage={usage} onExplorePlans={openPlans}/>
        <View style={s.dock}>
          <DockAction icon="close" label="Pass" background="#FFF" color="#542950" disabled={sending || matched || dailyLimit==='swipes'} onPress={()=>respond('pass')}/>
          <DockAction icon="star" label="Super Like" background="#55264F" color="white" disabled={!community || sending || matched || dailyLimit==='swipes' || dailyLimit==='interests'} onPress={()=>respond('super-like')}/>
          <DockAction icon="heart" label="Like" background="#DB8BCC" color="#291126" disabled={sending || matched || dailyLimit==='swipes' || dailyLimit==='interests'} onPress={()=>respond('like')}/>
        </View>
      </>}
      {!!error && <Text style={form.error}>{error}</Text>}
    </> : error ?
      <><Text style={form.error}>{error}</Text><Action title="Try again" onPress={() => setAttempt(a => a + 1)}/></> :
      <Spinner label="Loading profile…"/>}
    {dialog}
    {matched && <MatchModal visible name={person?.name} onClose={() => navigation.goBack()} onMatches={() => {
      setMatched(false);
      navigation.popTo('MainTabNavigator', {screen: 'Matches'});
    }}/>}
  </Screen>;
}

function DockAction({icon,label,background,color,disabled,onPress}: {
  icon:string; label:string; background:string; color:string; disabled?:boolean; onPress:()=>void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled}
    onPress={onPress} style={({pressed})=>[s.action,{backgroundColor:background,opacity:disabled || pressed ? 0.55 : 1}]}>
    <Icon name={icon} size={26} color={color}/>
  </Pressable>;
}
const s=StyleSheet.create({
  linkedin:{minHeight:44,alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:8},
  dock:{flexDirection:'row',alignSelf:'center',backgroundColor:'#110C1E',padding:8,borderRadius:40,gap:20},
  action:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center'},
});
