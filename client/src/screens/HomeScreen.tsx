// @refresh reset
import React, { useCallback, useState } from 'react';
import { View, Text, Image, StyleSheet, ImageBackground, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import {useCommunityAvailable} from '../services/capabilities';
import Screen from '../components/Screen';
import {browseCache} from '../services/browseCache';
import {feedProfileParams, matchedProfileParams, matching, message, type FeedItem, type FeedPage, type Match} from '../services/matching';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import PersonCard from '../components/PersonCard';
import {Spinner, Action, form} from '../components/MatchingForm';
import MainHeader from '../components/MainHeader';
import {useNotifications} from '../components/NotificationCenter';
import VerifiedBadge, {verifiedColor} from '../components/VerifiedBadge';
import apiService, { User } from '../services/api';
import { useFocusEffect } from '@react-navigation/native';
import {dailyLimitReached,dailyResetLabel,isFreeUsage,usePlanUsage,type Entitlements} from '../services/planAccess';

function getInitials(name?: string): string {
  if (!name) return '';
  return name.trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase();
}

type TrustDetails = {commitment: string | null; assets: {slot: string}[]};

function HomeActions({onTrust,onRecord,onWatch,community,user,trust}: {
  onTrust: () => void;
  onRecord: () => void;
  onWatch: () => void;
  community: boolean;
  user: User | null;
  trust: TrustDetails | null;
}) {
  const verified = user?.isVerified === true || user?.identityVerificationStatus === 'VERIFIED';
  const commitment = trust?.commitment?.trim();
  const recorded = trust?.assets.some(asset => asset.slot === 'intro') === true;
  const completed = [verified, !!commitment, recorded];
  const score = Math.round(completed.filter(Boolean).length * 100 / completed.length);
  const scoreReady = !!user && !!trust;
  return (
    <>
      <View style={styles.trustHeading}>
        <Text accessibilityRole="header" style={[styles.sectionTitle,styles.trustTitle]}>Build Your Trust Score</Text>
        {scoreReady && <Text style={styles.scoreText}>{score}%</Text>}
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel="Trust score"
        accessibilityValue={scoreReady ? {min:0,max:100,now:score} : {text:'Checking trust score'}}
        style={styles.scoreTrack}>
        {completed.map((done,index) => <View key={index} style={[styles.scoreSegment,done && styles.scoreComplete]}/>)}
      </View>
      <View style={styles.trustRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Add government ID" accessibilityHint="Open trust profile to verify identity"
          onPress={onTrust}
          style={({pressed}) => [styles.trustCard, pressed && styles.pressed]}>
          <View style={styles.trustIcon}>{verified ? <VerifiedBadge size={24}/> : <Icon name="card-account-details-outline" size={24} color="#FFC77A"/>}</View>
          <Text style={styles.trustLabel}>Add government ID</Text>
          <Text style={[styles.trustDetail,verified && styles.done]}>{verified?'Verified':user?.identityVerificationStatus==='PENDING'?'Pending':'Verify'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Add commitment level" disabled={!community}
          accessibilityState={{disabled: !community}} onPress={onTrust}
          style={({pressed}) => [styles.trustCard, pressed && styles.pressed]}>
          <View style={styles.trustIcon}><Icon name={commitment?'check-circle':'medal-outline'} size={24} color={commitment?verifiedColor:'#E6ABE9'}/></View>
          <Text style={styles.trustLabel}>Add commitment level</Text>
          <Text style={[styles.trustDetail,!!commitment && styles.done]}>{commitment || (community ? 'Set level' : 'Unavailable')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={recorded?'Watch intro video':'Record intro video'} disabled={!community}
          accessibilityState={{disabled: !community}} onPress={recorded?onWatch:onRecord}
          style={({pressed}) => [styles.trustCard, pressed && styles.pressed]}>
          <View style={styles.trustIcon}><Icon name={recorded?'play-circle-outline':'video-outline'} size={24} color={recorded?verifiedColor:'#CCA8FB'}/></View>
          <Text style={styles.trustLabel}>{recorded?'Watch Your Introduction':'Record Your Introduction'}</Text>
          <Text style={[styles.trustDetail,recorded && styles.done]}>{recorded?'Play video':community?'Record':'Unavailable'}</Text>
        </Pressable>
      </View>
    </>
  );
}

function MatchPreviewCard({row,onPress,width}:{row:FeedItem;onPress:()=>void;width:number}) {
  const {candidate,score}=row;
  const photo=candidate.profilePhotoUrl;
  const [failedPhoto,setFailedPhoto]=useState<string|null>(null);
  return <Pressable accessibilityRole="button" accessibilityLabel={'View potential match '+candidate.name}
    onPress={onPress} style={({pressed})=>[styles.previewCard,{width},pressed&&styles.pressed]}>
    <View style={styles.previewAvatar}>
      {photo&&failedPhoto!==photo
        ? <Image source={{uri:photo}} style={StyleSheet.absoluteFill} resizeMode="cover" onError={()=>setFailedPhoto(photo)}/>
        : <Text style={styles.previewInitials}>{getInitials(candidate.name)}</Text>}
    </View>
    <View style={styles.previewLines}>
      <View style={styles.nameRow}>
        <Text numberOfLines={1} style={styles.previewName}>{candidate.name}</Text>
        {candidate.isVerified&&<VerifiedBadge size={15}/>}
      </View>
      {!!candidate.role?.roleName&&<Text numberOfLines={1} style={styles.previewRole}>{candidate.role.roleName}</Text>}
      {typeof score==='number'&&Number.isFinite(score)&&<Text style={styles.previewScore}>{Math.round(score*100)}% match</Text>}
    </View>
    <Icon name="chevron-right" size={18} color="#C8A7E0"/>
  </Pressable>;
}

function PotentialMatches({usage,checkingUsage,matchingVersion,onUnlock,onDiscover,onProfile}:{
  usage:Entitlements|null;checkingUsage:boolean;matchingVersion:number;
  onUnlock:()=>void;onDiscover:()=>void;onProfile:(row:FeedItem)=>void;
}) {
  const {width}=useWindowDimensions();
  const limit=dailyLimitReached(usage);
  const locked=isFreeUsage(usage)&&limit!==null;
  const checking=checkingUsage&&!usage;
  const canLoad=!locked&&!checking;
  const [page,setPage]=useState<FeedPage|null>(()=>browseCache.peek<FeedPage>('feed')??null);
  const [loading,setLoading]=useState(!page);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);

  useFocusEffect(useCallback(()=>{
    if(!canLoad)return;
    let live=true;
    const cached=browseCache.peek<FeedPage>('feed');
    setPage(cached??null);
    setLoading(!cached);
    setError('');
    matching.feed().then(result=>{if(live)setPage(result);})
      .catch(e=>{if(live)setError(message(e));})
      .finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[canLoad,matchingVersion,attempt]));

  // Keep the Home rail small, and respect whichever finite daily allowance
  // is smallest for a Free member. Discover still owns interaction enforcement.
  const available=isFreeUsage(usage)&&usage
    ? Math.min(3,usage.swipesRemaining??3,usage.interestsRemaining??3,usage.matchesRemaining??3)
    : 3;
  const rows=(page?.items??[]).filter(row=>row?.candidate?.id).slice(0,Math.max(0,available));
  const cardWidth=Math.min(270,Math.max(180,(width-36)*.78));

  return <View style={styles.potentialSection}>
    <View style={styles.potentialHeading}>
      <Text accessibilityRole="header" style={[styles.sectionTitle,styles.potentialTitle]}>Potential Matches Are Waiting</Text>
      {!locked&&!checking&&rows.length>0&&<Pressable accessibilityRole="button" accessibilityLabel="See all potential matches"
        onPress={onDiscover} hitSlop={8} style={styles.seeAll}>
        <Text style={styles.seeAllText}>See all</Text><Icon name="chevron-right" size={16} color="#D9A8EF"/>
      </Pressable>}
    </View>
    {locked&&usage ? <>
      <Pressable accessibilityRole="button" accessibilityLabel="Unlock Matches" onPress={onUnlock}
        style={({pressed})=>[styles.preview,pressed&&styles.pressed]}>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.previewRail}>
          {[0,1].map(index=><View key={index} style={[styles.previewCard,{width:cardWidth}]}>
            <View style={styles.previewAvatar}><Icon name="account" size={32} color="#756981"/></View>
            <View style={styles.previewLines}><View style={styles.longLine}/><View style={styles.shortLine}/></View>
          </View>)}
        </View>
        <View style={styles.unlock}><Icon name="lock" size={15} color="#B87926"/><Text style={styles.unlockText}>Unlock Matches</Text></View>
      </Pressable>
      <Text style={styles.limitCaption}>{limit==='matches'?'You reached today’s match allowance.':limit==='swipes'?'You used today’s swipes.':'You used today’s likes.'} Resets {dailyResetLabel(usage)}.</Text>
    </> : checking||(!page&&loading) ? (
      <View accessibilityLabel="Loading potential matches" style={styles.skeletonRail}>
        {[0,1].map(index=><View key={index} style={[styles.skeletonCard,{width:cardWidth}]}>
          <View style={styles.skeletonAvatar}/><View style={styles.previewLines}><View style={styles.longLine}/><View style={styles.shortLine}/></View>
        </View>)}
      </View>
    ) : rows.length>0 ? (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionRail}>
        {rows.map(row=><MatchPreviewCard key={row.candidate.id} row={row} width={cardWidth} onPress={()=>onProfile(row)}/>)}
      </ScrollView>
    ) : (
      <View style={styles.emptyPreview}>
        <Icon name={error?'wifi-off':'account-search-outline'} size={25} color="#C6A4DF"/>
        <Text style={styles.previewRole}>{error?'Couldn’t load potential matches.':'No new potential matches right now.'}</Text>
        {error&&<Pressable accessibilityRole="button" accessibilityLabel="Retry potential matches" onPress={()=>setAttempt(n=>n+1)}>
          <Text style={styles.seeAllText}>Retry</Text>
        </Pressable>}
      </View>
    )}
  </View>;
}

export default function HomeScreen({ navigation }: { navigation: any }) {
  const community = useCommunityAvailable();
  const {matchingVersion} = useNotifications();
  const {usage,loading:checkingUsage}=usePlanUsage(true,matchingVersion);
  const [user, setUser] = useState<User | null>(null);
  const [trust,setTrust]=useState<TrustDetails|null>(()=>browseCache.peek<TrustDetails>('trust/me')??null);
  useFocusEffect(useCallback(()=>{
    if(!community)return;
    let live=true;
    browseCache.read<TrustDetails>('trust/me',()=>apiService.request('/api/media/profile/me'))
      .then(value=>{if(live)setTrust(value);}).catch(()=>{});
    return()=>{live=false;};
  },[community]));

  const [recent, setRecent] = useState<Match[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      setLoading(true); setError('');
      const recentMatches = (rows: Match[]) => rows
        .filter(row => row?.receiver?.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, 3);
      const matches = browseCache.peek<Match[]>('matches');
      setRecent(matches ? recentMatches(matches) : null);
      const me = browseCache.peek<User>('me');
      if (me) setUser(me);
      else void apiService.getUser().then(saved => {if (live && saved) setUser(current => current ?? saved);}).catch(() => {});
      Promise.allSettled([
        apiService.refreshUser().then(me => {if (live) setUser(me);}),
        matching.matches().then(rows => {if (live) setRecent(recentMatches(rows));}),
      ]).then(results => {
        if (!live) return;
        const failure = results.find(result => result.status === 'rejected');
        if (failure?.status === 'rejected') setError(message(failure.reason));
        setLoading(false);
      });
      return () => {live = false;};
    }, [attempt, matchingVersion])
  );

  const initials = getInitials(user?.fullName);
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  return (
    <Screen scroll contentContainerStyle={styles.page}>
      <MainHeader style={styles.header} onLogoPress={()=>navigation.navigate('Profile')} onBellPress={community ? () => navigation.navigate('NotificationsScreen') : undefined}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Open Profile" onPress={()=>navigation.navigate('Profile')} style={({pressed})=>[styles.greeting,pressed&&styles.pressed]}>
        <View style={styles.avatar}>
          {user?.profilePhotoUrl ? <Image source={{uri:user.profilePhotoUrl}} style={StyleSheet.absoluteFill}/> :
            <Text style={styles.name}>{initials}</Text>}
        </View>
        <View style={styles.greetingCopy}>
          <View style={styles.nameRow}><Text style={styles.name}>Hi, {firstName}</Text>{(user?.isVerified || user?.identityVerificationStatus==='VERIFIED') && <VerifiedBadge size={19}/>}</View>
          <Text style={styles.caption}>{user?.roleSchema?.roleName || "Let’s get you ready to make your first connection."}</Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Search Discover" accessibilityHint="Opens Discover and focuses search"
        style={({pressed})=>[styles.search,pressed&&styles.pressed]}
        onPress={()=>navigation.navigate('Discover',{focusSearch:true})}>
        <Icon name="magnify" size={19} color="#D5CBDB"/>
        <Text style={styles.searchPlaceholder}>Search by name or role</Text>
      </Pressable>
      <ImageBackground source={require('../assets/images/bg-card.png')} style={styles.banner} resizeMode="cover">
        <View style={styles.bannerCopy}>
          <Text style={styles.title}>Build With People Who Mean Business.</Text>
          <Text style={styles.subtitle}>Discover people whose profiles match what you’re looking for.</Text>
        </View>
        <Image source={require('../assets/images/people-illustration.png')} style={styles.image} resizeMode="contain"/>
      </ImageBackground>
      <HomeActions community={community} user={user} trust={trust}
        onTrust={() => navigation.navigate('TrustProfile')} onRecord={() => navigation.navigate('RecordIntroVideoScreen')} onWatch={()=>navigation.navigate('SavedIntroVideoScreen',{personId:'me'})}/>
      <PotentialMatches usage={usage} checkingUsage={checkingUsage} matchingVersion={matchingVersion}
        onUnlock={()=>navigation.navigate('PlansScreen')} onDiscover={()=>navigation.navigate('Discover')}
        onProfile={row=>navigation.navigate('UserDetailScreen',feedProfileParams(row))}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Update profile" onPress={() => navigation.navigate('EditProfileScreen')}
        style={({pressed}) => [styles.tip, pressed && styles.pressed]}>
        <Icon name="lightbulb-outline" size={17} color="#F4C775"/>
        <Text style={styles.tipText}>Keep your profile details up to date.</Text>
        <Text style={styles.tipAction}>Update profile</Text>
      </Pressable>
      <View style={styles.recent}>
            {!!error && <><Text style={form.error}>{error}</Text><Action title="Try again" onPress={() => setAttempt(n => n + 1)}/></>}
            {loading && !recent && <Spinner label="Loading profiles…"/>}
            {recent && <>
                <Text style={form.label}>Recent matches</Text>
                {recent.length ? recent.map(row => <PersonCard key={row.id} person={row.receiver} role={row.receiver.roleSchema} score={row.score} tier={row.matchTier}>
                  <Action title="View profile" onPress={() => navigation.navigate('UserDetailScreen', matchedProfileParams(row))}/>
                </PersonCard>) : <Text style={form.body}>A match appears when you both like each other.</Text>}
              </>}
            <Action title="View matches" onPress={() => navigation.navigate("Matches")}/>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {paddingHorizontal:18, paddingBottom:18, gap:10},
  header: {paddingHorizontal:0, marginBottom:0},
  greeting: {flexDirection:'row', alignItems:'center', gap:10},
  avatar: {width:36,height:36,borderRadius:18,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:'#65377F'},
  greetingCopy: {flex:1},
  name: {fontFamily:'Inter-Bold',fontSize:16,color:'#FFF',flexShrink:1},
  nameRow:{flexDirection:'row',alignItems:'center',gap:5},
  caption: {fontFamily:'Inter-Regular',fontSize:12,color:'#D1CADB'},
  search: {flexDirection:'row',alignItems:'center',gap:8,minHeight:44,paddingHorizontal:12,paddingVertical:6,borderRadius:24,backgroundColor:'#373344'},
  searchPlaceholder: {flex:1,color:'#CEC7D3',fontFamily:'Inter-Regular',fontSize:13},
  banner: {minHeight:118,borderRadius:13,overflow:'hidden',justifyContent:'center',padding:16,backgroundColor:'#79218E'},
  bannerCopy: {width:'62%',gap:6},
  title: {color:'#FFF',fontFamily:'ZenDots-Regular',fontSize:16,lineHeight:21},
  subtitle: {color:'#F0DDF0',fontFamily:'Inter-Regular',fontSize:12,lineHeight:16},
  image: {width:'38%',height:'100%',position:'absolute',bottom:-3,right:0},
  sectionTitle: {marginTop:8,fontFamily:'ZenDots-Regular',fontSize:15,color:'#FFF'},
  trustHeading:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:8,marginTop:8},
  trustTitle:{flexShrink:1,marginTop:0},
  scoreText:{fontFamily:'Inter-Bold',fontSize:15,color:verifiedColor},
  scoreTrack:{flexDirection:'row',gap:4,marginTop:-3},
  scoreSegment:{flex:1,height:5,borderRadius:4,backgroundColor:'#473754'},
  scoreComplete:{backgroundColor:verifiedColor},
  trustRow: {flexDirection:'row',gap:8,alignItems:'stretch'},
  trustCard: {flex:1,minWidth:0,alignItems:'center',gap:5,paddingHorizontal:5,paddingVertical:10,
    borderRadius:11,backgroundColor:'#221C33'},
  trustIcon:{height:28,justifyContent:'center',alignItems:'center'},
  trustLabel: {minHeight:34,color:'#F0EBF3',fontFamily:'Inter-Medium',fontSize:12,lineHeight:17,textAlign:'center',textAlignVertical:'center'},
  trustDetail: {color:'#D9A8EF',fontFamily:'Inter-Medium',fontSize:11,lineHeight:15,textAlign:'center',marginTop:'auto'},
  done:{color:verifiedColor},
  limitCaption:{fontFamily:'Inter-Regular',fontSize:11,color:'#CBB2E4',lineHeight:16},
  potentialSection:{gap:8,marginTop:2},
  potentialHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  potentialTitle:{marginTop:0,flexShrink:1},
  seeAll:{flexDirection:'row',alignItems:'center',minHeight:32},
  seeAllText:{fontFamily:'Inter-Medium',fontSize:12,color:'#D9A8EF'},
  suggestionRail:{gap:10,paddingVertical:1},
  skeletonRail:{flexDirection:'row',gap:10,overflow:'hidden'},
  emptyPreview:{minHeight:74,alignItems:'center',flexDirection:'row',gap:10,padding:12,borderRadius:12,backgroundColor:'#211A30',borderWidth:1,borderColor:'#352744'},
  skeletonCard:{height:86,borderRadius:12,backgroundColor:'#211A30',flexDirection:'row',alignItems:'center',padding:12,gap:14,opacity:0.75},
  skeletonAvatar:{width:44,height:44,borderRadius:22,backgroundColor:'#4A3E54'},
  preview: {minHeight:86,overflow:'hidden',justifyContent:'center',alignItems:'center'},
  previewRail: {...StyleSheet.absoluteFillObject,flexDirection:'row',gap:10,opacity:0.6},
  previewCard: {minHeight:86,flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:12,
    backgroundColor:'#211A30',borderWidth:1,borderColor:'#352744'},
  previewAvatar: {width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center',overflow:'hidden',backgroundColor:'#4A3E54'},
  previewLines: {flex:1,minWidth:0,gap:4},
  previewInitials:{fontFamily:'Inter-Bold',fontSize:16,color:'#EADCF3'},
  previewName:{flexShrink:1,fontFamily:'Inter-Bold',fontSize:13,color:'#FFF'},
  previewRole:{fontFamily:'Inter-Regular',fontSize:11,color:'#D1C9DB',flexShrink:1},
  previewScore:{fontFamily:'Inter-Medium',fontSize:11,color:'#DEA9F5'},
  longLine: {width:'72%',height:7,borderRadius:5,backgroundColor:'#55475E'},
  shortLine: {width:'45%',height:6,borderRadius:5,backgroundColor:'#463A51'},
  unlock: {flexDirection:'row',alignItems:'center',gap:6,borderRadius:10,paddingVertical:8,paddingHorizontal:13,backgroundColor:'#FFF'},
  unlockText: {fontFamily:'Inter-Bold',fontSize:13,color:'#291C32'},
  tip: {minHeight:44,flexDirection:'row',alignItems:'center',gap:7,backgroundColor:'#221C33',borderRadius:8,paddingHorizontal:10},
  tipText: {flex:1,color:'#D1C9D7',fontFamily:'Inter-Regular',fontSize:11},
  tipAction: {color:'#E1A5F2',fontFamily:'Inter-Bold',fontSize:11},
  recent: {gap:10,marginTop:6},
  pressed: {opacity:0.8},
});
