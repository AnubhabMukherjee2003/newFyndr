// @refresh reset
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {browseCache} from '../services/browseCache';
import {useCommunityAvailable} from '../services/capabilities';
import Screen from '../components/Screen';
import {useAppDialog} from '../components/AppDialog';
import {dailyLimitReached,isPlanRestriction,usePlanUsage} from '../services/planAccess';
import {DailyLimitNotice} from '../components/DailyLimitNotice';
import {useNotifications} from '../components/NotificationCenter';
import {Spinner,Action,form} from '../components/MatchingForm';
import MatchModal from '../components/MatchModal';
import MainHeader from '../components/MainHeader';
import api from '../services/api';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import PersonCard from '../components/PersonCard';
import {matching,message,type Match,type PublicProfile} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

type Connection =
  | {kind:'checking'|'unmatched'|'pending'|'error'}
  | {kind:'matched';match?:Match};

export default function UserDetailScreen({navigation,route}:NativeStackScreenProps<RootStackParamList,'UserDetailScreen'>) {
  const community=useCommunityAvailable();
  const {matchingVersion}=useNotifications();
  const {personId,fromFeed}=route.params;
  const {usage,recordSwipe,recordLimit}=usePlanUsage(fromFeed===true,matchingVersion);
  const dailyLimit=dailyLimitReached(usage);
  const openPlans=()=>navigation.navigate('PlansScreen');
  const {showDialog,dialog}=useAppDialog();
  const [person,setPerson]=useState<PublicProfile|null>(null);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [connectionAttempt,setConnectionAttempt]=useState(0);
  const [sending,setSending]=useState(false);
  const [celebrating,setCelebrating]=useState(false);
  const [connection,setConnection]=useState<Connection>(()=>{
    const match=browseCache.peek<Match[]>('matches')?.find(row=>row.receiver?.id===personId);
    return match?{kind:'matched',match}:{kind:'checking'};
  });
  const connectionRequest=useRef(0);
  const pendingPeer=useRef<string|null>(null);
  const [trust,setTrust]=useState<{linkedinUrl?:string;commitment?:string;assets?:{slot:string}[]}>();

  useFocusEffect(useCallback(()=>{
    let live=true;
    const request=++connectionRequest.current;
    const cached=browseCache.peek<Match[]>('matches')?.find(row=>row.receiver?.id===personId);
    setConnection(cached?{kind:'matched',match:cached}:pendingPeer.current===personId?{kind:'pending'}:{kind:'checking'});
    matching.matches(connectionAttempt>0).then(rows=>{
      if(!live||request!==connectionRequest.current)return;
      const match=rows.find(row=>row.receiver?.id===personId);
      if(match)pendingPeer.current=null;
      setConnection(match?{kind:'matched',match}:pendingPeer.current===personId?{kind:'pending'}:{kind:'unmatched'});
    }).catch(()=>{
      if(live&&request===connectionRequest.current)setConnection(pendingPeer.current===personId?{kind:'pending'}:{kind:'error'});
    });
    return()=>{live=false;};
  },[personId,matchingVersion,connectionAttempt]));

  useEffect(()=>{
    let live=true;
    setTrust(undefined);
    if(community)api.request<{linkedinUrl?:string;commitment?:string;assets?:{slot:string}[]}>('/api/media/profile/'+encodeURIComponent(personId))
      .then(info=>{if(live)setTrust(info);}).catch(()=>{});
    return()=>{live=false;};
  },[community,personId]);

  useEffect(()=>{
    let live=true;
    setPerson(browseCache.peek<PublicProfile>('person/'+personId)??null);
    setError('');
    matching.publicProfile(personId).then(p=>{if(live)setPerson(p);}).catch(e=>{if(live)setError(message(e));});
    return()=>{live=false;};
  },[personId,attempt,matchingVersion]);

  const isMatched=connection.kind==='matched';
  const canSwipe=!!fromFeed&&!isMatched&&connection.kind!=='pending'&&connection.kind!=='checking';
  const match=isMatched?connection.match:undefined;
  const score=match?match.score:route.params.score;
  const coverage=match?match.coverage:route.params.coverage;
  const tier=match?match.matchTier:route.params.matchTier;
  const lock=useRef(false);
  const openChat=()=>{
    if(!person||!community||!isMatched)return;
    setCelebrating(false);
    navigation.navigate('MessagesScreen',{peer:person.id,name:person.name});
  };
  const openDiscover=()=>navigation.popTo('MainTabNavigator',{screen:'Discover'});
  const openMatches=()=>navigation.popTo('MainTabNavigator',{screen:'Matches'});
  function scoreHelp(){
    showDialog('How your match score works',
      'Your answers under “What you’re looking for” are compared with this member’s “What you offer” answers for matching questions configured for your roles. A score appears when at least one question has comparable answers. Either member may need to answer their own questions, or the role pairing may have no comparable questions. Review your own preferences in Edit Profile and return to Discover to see refreshed suggestions.',
      [{text:'Edit my profile',onPress:()=>navigation.navigate('EditProfileScreen')},{text:'Got it',style:'cancel'}]);
  }
  function connectionHelp(){
    const explanation=isMatched
      ? 'You both liked each other and your mutual match is confirmed. Open Chat to start a conversation, or view the trust profile and documents to learn more.'
      : connection.kind==='pending'
      ? 'Both likes are saved. The match will be created automatically when both members have daily match allowance. Chat becomes available once that happens.'
      : 'This is another member’s public profile. You can review their details and express interest from Discover or your incoming likes. Chat becomes available when you both like each other and a mutual match is confirmed.';
    showDialog('How to connect',explanation,[{text:'Got it'}]);
  }

  async function respond(action:'like'|'pass'|'super-like'){
    if(!person||!canSwipe||lock.current||dailyLimit==='swipes'||(dailyLimit==='interests'&&action!=='pass'))return;
    lock.current=true;setSending(true);setError('');
    try{
      const result=await matching.interact(action,person.id);
      if(!navigation.isFocused())return;
      recordSwipe(action,result.counted!==false,!!result.matched);
      if(action!=='pass'&&result.matched){
        connectionRequest.current++;
        pendingPeer.current=null;
        setConnection({kind:'matched'});
        setCelebrating(true);
      }else if(result.pendingMatch){
        connectionRequest.current++;
        pendingPeer.current=person.id;
        setConnection({kind:'pending'});
        showDialog('Match pending','Both likes are saved. Your match will appear when both members have daily match allowance.');
      }else navigation.goBack();
    }catch(e){
      if(recordLimit(e)){if(!usage)setError(message(e));}
      else if(isPlanRestriction(e))showDialog('Membership limit',message(e),[{text:'Later',style:'cancel'},{text:'View plans',onPress:openPlans}]);
      else setError(message(e));
      lock.current=false;
    }finally{setSending(false);}
  }

  return <Screen scroll contentContainerStyle={form.page}>
    <MainHeader showBack onBackPress={()=>navigation.goBack()} style={{paddingHorizontal:0}}/>
    {person ? <>
      <PersonCard person={person} role={person.roleSchema} details availability={trust?.commitment} score={score}
        tier={tier} coverage={coverage} onScoreHelp={scoreHelp}>
        {trust?.linkedinUrl&&/^https:\/\/([a-z0-9-]+\.)*linkedin\.com\//i.test(trust.linkedinUrl)&&<Pressable accessibilityRole="link" accessibilityLabel="Open LinkedIn profile"
          style={s.linkedin} onPress={()=>Linking.openURL(trust.linkedinUrl!).catch(()=>setError('Unable to open LinkedIn.'))}>
          <Icon name="linkedin" color="#7BBEFF" size={24}/><Text style={form.label}>LinkedIn</Text>
        </Pressable>}
      </PersonCard>
      <View style={[s.connection,isMatched&&s.matchedConnection]}>
        <View style={s.connectionHeading}>
          <Icon name={isMatched?'check-circle-outline':connection.kind==='pending'?'clock-outline':'account-heart-outline'} size={23} color={isMatched?'#80E1B5':'#D9A8EF'}/>
          <Text style={s.connectionTitle}>{isMatched?'You’re a match!':connection.kind==='pending'?'Match pending':connection.kind==='checking'?'Checking connection…':'Connect with '+person.name.split(' ')[0]}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="How to connect" hitSlop={8} onPress={connectionHelp} style={s.info}>
            <Icon name="information-outline" size={22} color="#D7B3ED"/>
          </Pressable>
        </View>
        {connection.kind==='checking'?<Spinner label="Checking match status"/>:
          isMatched?<><Text style={s.connectionCopy}>You both liked each other. {community?'Start a conversation whenever you’re ready.':'Chat will be available when the service is connected.'}</Text>
            {community?<Pressable accessibilityRole="button" accessibilityLabel="Open chat" onPress={openChat} style={({pressed})=>[s.chat,pressed&&form.pressed]}>
              <Icon name="message-text-outline" size={20} color="#FFF"/><Text style={s.chatText}>Chat</Text>
            </Pressable>:<Action title="View matches" onPress={openMatches}/>}</>:
          connection.kind==='pending'?<><Text style={s.connectionCopy}>Both likes are saved. Chat will open when both members have match allowance again.</Text>
            <Action title="Continue browsing" onPress={openDiscover}/></>:
          <>
            <Text style={s.connectionCopy}>{connection.kind==='error'?'Couldn’t confirm match status. Try checking again.':fromFeed?'Like this profile if you’re interested. Chat opens when a mutual match is confirmed.':'Chat opens once you both like each other and a mutual match is confirmed.'}</Text>
            {connection.kind==='error'&&<Action title="Check connection again" onPress={()=>setConnectionAttempt(n=>n+1)}/>}
            {!fromFeed&&connection.kind!=='error'&&<Action title="Browse Discover" onPress={openDiscover}/>}
          </>}
      </View>
      {canSwipe&&<>
        <DailyLimitNotice usage={usage} onExplorePlans={openPlans}/>
        <View style={s.dock}>
          <DockAction icon="close" label="Pass" background="#FFF" color="#542950" disabled={sending||dailyLimit==='swipes'} onPress={()=>respond('pass')}/>
          <DockAction icon="star" label="Super Like" background="#55264F" color="white" disabled={!community||sending||dailyLimit==='swipes'||dailyLimit==='interests'} onPress={()=>respond('super-like')}/>
          <DockAction icon="heart" label="Like" background="#DB8BCC" color="#291126" disabled={sending||dailyLimit==='swipes'||dailyLimit==='interests'} onPress={()=>respond('like')}/>
        </View>
      </>}
      {community&&trust?.assets?.some(asset=>asset.slot==='intro')&&<Action title="Watch introduction" onPress={()=>navigation.navigate('SavedIntroVideoScreen',{personId:person.id})}/>}
      {community&&<Action title="Trust profile & documents" onPress={()=>navigation.navigate('TrustProfile',{personId:person.id})}/>}
      {!!error&&<Text style={form.error}>{error}</Text>}
    </>:error?
      <><Text style={form.error}>{error}</Text><Action title="Try again" onPress={()=>setAttempt(a=>a+1)}/></>:
      <Spinner label="Loading profile…"/>}
    {dialog}
    {celebrating&&<MatchModal visible name={person?.name} onChat={community?openChat:undefined} onClose={()=>navigation.goBack()} onMatches={()=>{
      setCelebrating(false);
      navigation.popTo('MainTabNavigator',{screen:'Matches'});
    }}/>}
  </Screen>;
}

function DockAction({icon,label,background,color,disabled,onPress}:{
  icon:string;label:string;background:string;color:string;disabled?:boolean;onPress:()=>void;
}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled}
    onPress={onPress} style={({pressed})=>[s.dockTarget,{opacity:disabled||pressed?0.55:1}]}>
    <View style={[s.action,{backgroundColor:background}]}><Icon name={icon} size={26} color={color}/></View>
    <Text style={s.dockLabel}>{label}</Text>
  </Pressable>;
}
const s=StyleSheet.create({
  linkedin:{minHeight:44,alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:8},
  connection:{backgroundColor:'#211B31',borderRadius:16,borderWidth:1,borderColor:'#453653',padding:14,gap:9},
  matchedConnection:{borderColor:'#3D725F'},
  connectionHeading:{flexDirection:'row',alignItems:'center',gap:8},
  connectionTitle:{flex:1,color:'#FFF',fontFamily:'Inter-Bold',fontSize:15},
  info:{width:36,height:36,alignItems:'center',justifyContent:'center'},
  connectionCopy:{color:'#D4C9DF',fontFamily:'Inter-Regular',fontSize:13,lineHeight:20},
  chat:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,backgroundColor:'#783AB0',borderRadius:12,marginTop:3},
  chatText:{fontFamily:'Inter-Bold',fontSize:15,color:'#FFF'},
  dock:{flexDirection:'row',alignSelf:'center',backgroundColor:'#110C1E',padding:10,borderRadius:26,gap:20},
  dockTarget:{alignItems:'center',gap:5,minWidth:56},
  dockLabel:{fontFamily:'Inter-Medium',fontSize:11,color:'#DDCBE7'},
  action:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center'},
});
