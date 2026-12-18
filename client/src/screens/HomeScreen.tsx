// @refresh reset
import React, { useCallback, useState } from 'react';
import { View, Text, Image, StyleSheet, ImageBackground, Pressable, TextInput } from 'react-native';
import {useCommunityAvailable} from '../services/capabilities';
import Screen from '../components/Screen';
import {browseCache} from '../services/browseCache';
import {matchedProfileParams, matching, message, type FeedPage, type Match} from '../services/matching';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useAppDialog} from '../components/AppDialog';
import PersonCard from '../components/PersonCard';
import {Spinner, Action, form} from '../components/MatchingForm';
import MainHeader from '../components/MainHeader';
import apiService, { User } from '../services/api';
import { useFocusEffect } from '@react-navigation/native';

function getInitials(name?: string): string {
  if (!name) return '';
  return name.trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase();
}

function HomeActions({onDiscover, onCommitment, onVideo, community}: {
  onDiscover: () => void;
  onCommitment: () => void;
  onVideo: () => void;
  community: boolean;
}) {
  const previewRows = browseCache.peek<FeedPage>('feed')?.items;
  const {showDialog, dialog} = useAppDialog();
  return (
    <>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Build Your Trust Score</Text>
      <View style={styles.trustRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Add government ID" accessibilityHint="Check verification availability"
          onPress={() => showDialog('Government ID', 'Identity verification is coming soon.')}
          style={({pressed}) => [styles.trustCard, pressed && styles.pressed]}>
          <Icon name="card-account-details-outline" size={21} color="#FFC77A"/>
          <Text style={styles.trustLabel}>Add government ID</Text>
          <Text style={styles.trustDetail}>Coming soon</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Add commitment level" disabled={!community}
          accessibilityState={{disabled: !community}} onPress={onCommitment}
          style={({pressed}) => [styles.trustCard, pressed && styles.pressed]}>
          <Icon name="medal-outline" size={21} color="#E6ABE9"/>
          <Text style={styles.trustLabel}>Add commitment level</Text>
          <Text style={styles.trustDetail}>{community ? 'Set level' : 'Unavailable'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Record intro video" disabled={!community}
          accessibilityState={{disabled: !community}} onPress={onVideo}
          style={({pressed}) => [styles.trustCard, pressed && styles.pressed]}>
          <Icon name="video-outline" size={21} color="#CCA8FB"/>
          <Text style={styles.trustLabel}>Intro video</Text>
          <Text style={styles.trustDetail}>{community ? 'Record' : 'Unavailable'}</Text>
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Potential Matches Are Waiting</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Unlock Matches" onPress={onDiscover}
        style={({pressed}) => [styles.preview, pressed && styles.pressed]}>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.previewRail}>
          {[0, 1].map(index => {
            const photo = previewRows?.[index]?.candidate?.profilePhotoUrl;
            return <View key={index} style={styles.previewCard}>
              {photo ? <Image source={{uri:photo}} blurRadius={9} style={styles.previewAvatar}/> :
                <View style={styles.previewAvatar}><Icon name="account" size={32} color="#756981"/></View>}
              <View style={styles.previewLines}><View style={styles.longLine}/><View style={styles.shortLine}/></View>
            </View>;
          })}
        </View>
        <View style={styles.unlock}><Icon name="lock" size={15} color="#B87926"/><Text style={styles.unlockText}>Unlock Matches</Text></View>
      </Pressable>
      {dialog}
    </>
  );
}

export default function HomeScreen({ navigation }: { navigation: any }) {
  const community = useCommunityAvailable();
  const [user, setUser] = useState<User | null>(null);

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
    }, [attempt])
  );

  const initials = getInitials(user?.fullName);
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  return (
    <Screen scroll contentContainerStyle={styles.page}>
      <MainHeader style={styles.header} onBellPress={community ? () => navigation.navigate('NotificationsScreen') : undefined}/>
      <View style={styles.greeting}>
        <View style={styles.avatar}>
          {user?.profilePhotoUrl ? <Image source={{uri:user.profilePhotoUrl}} style={StyleSheet.absoluteFill}/> :
            <Text style={styles.name}>{initials}</Text>}
        </View>
        <View style={styles.greetingCopy}>
          <Text style={styles.name}>Hi, {firstName}</Text>
          <Text style={styles.caption}>{user?.roleSchema?.roleName || "Let’s get you ready to make your first connection."}</Text>
        </View>
      </View>
      <View style={styles.search}>
        <Icon name="magnify" size={19} color="#D5CBDB"/>
        <TextInput accessibilityLabel="Search Discover" placeholder="Search by name or role"
          placeholderTextColor="#CEC7D3" returnKeyType="search" style={styles.searchInput}
          onSubmitEditing={({nativeEvent}) => navigation.navigate('Discover', {search: nativeEvent.text.trim()})}/>
      </View>
      <ImageBackground source={require('../assets/images/bg-card.png')} style={styles.banner} resizeMode="cover">
        <View style={styles.bannerCopy}>
          <Text style={styles.title}>Build With People Who Mean Business.</Text>
          <Text style={styles.subtitle}>Discover people whose profiles match what you’re looking for.</Text>
        </View>
        <Image source={require('../assets/images/people-illustration.png')} style={styles.image} resizeMode="contain"/>
      </ImageBackground>
      <HomeActions community={community} onDiscover={() => navigation.navigate('Discover')}
        onCommitment={() => navigation.navigate('EditProfileScreen', {section: 'commitment'})}
        onVideo={() => navigation.navigate('RecordIntroVideoScreen')}/>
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
  name: {fontFamily:'Inter-Bold',fontSize:16,color:'#FFF'},
  caption: {fontFamily:'Inter-Regular',fontSize:12,color:'#D1CADB'},
  search: {flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,borderRadius:24,backgroundColor:'#373344'},
  searchInput: {flex:1,minHeight:44,paddingVertical:6,color:'#FFF',fontFamily:'Inter-Regular',fontSize:13},
  banner: {minHeight:118,borderRadius:13,overflow:'hidden',justifyContent:'center',padding:16,backgroundColor:'#79218E'},
  bannerCopy: {width:'62%',gap:6},
  title: {color:'#FFF',fontFamily:'ZenDots-Regular',fontSize:16,lineHeight:21},
  subtitle: {color:'#F0DDF0',fontFamily:'Inter-Regular',fontSize:12,lineHeight:16},
  image: {width:'38%',height:'100%',position:'absolute',bottom:-3,right:0},
  sectionTitle: {marginTop:8,fontFamily:'ZenDots-Regular',fontSize:15,color:'#FFF'},
  trustRow: {flexDirection:'row',gap:8},
  trustCard: {flex:1,minWidth:0,minHeight:64,alignItems:'center',justifyContent:'center',gap:3,padding:7,
    borderRadius:10,backgroundColor:'#221C33'},
  trustLabel: {color:'#F0EBF3',fontFamily:'Inter-Medium',fontSize:12,textAlign:'center'},
  trustDetail: {color:'#D9A8EF',fontFamily:'Inter-Medium',fontSize:11},
  preview: {minHeight:86,overflow:'hidden',justifyContent:'center',alignItems:'center'},
  previewRail: {...StyleSheet.absoluteFillObject,flexDirection:'row',gap:10,opacity:0.6},
  previewCard: {width:'82%',flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:12,
    backgroundColor:'#211A30',borderWidth:1,borderColor:'#352744'},
  previewAvatar: {width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center',backgroundColor:'#4A3E54'},
  previewLines: {flex:1,gap:7},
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
