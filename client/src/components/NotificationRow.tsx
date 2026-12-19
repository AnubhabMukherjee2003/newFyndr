import React, {useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {getInitials} from '../styles/discoverCard';
import {typography} from '../styles/tokens';
import type {Person} from '../services/matching';
import {ToolButton} from './BrowseControls';
import VerifiedBadge from './VerifiedBadge';

export const notificationPage = {paddingHorizontal:20, paddingTop:6, paddingBottom:24};

export function NotificationHeader({count, hasMore, onBack, onRead}: {
  count:number; hasMore:boolean; onBack:()=>void; onRead?:()=>void;
}) {
  return <View>
    <View style={s.header}>
      <ToolButton label="Back" icon="chevron-left" onPress={onBack}/>
      <Text accessibilityRole="header" style={s.title}>Notifications</Text>
      <View style={{width:48}}/>
    </View>
    <View style={s.toolbar}>
      <Text style={s.count}>All Notifications ({count}{hasMore ? '+' : ''})</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Mark loaded notifications as read"
        disabled={!onRead} accessibilityState={{disabled:!onRead}} onPress={onRead} style={s.readTarget}>
        <Text style={[s.readLink,!onRead && s.muted]}>Mark as read</Text>
      </Pressable>
    </View>
  </View>;
}

function relativeTime(stamp:string) {
  const date = new Date(stamp);
  if (!Number.isFinite(date.getTime())) return '';
  const minutes = Math.max(0,Math.floor((Date.now()-date.getTime())/60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + 'm ago';
  if (minutes < 1440) return Math.floor(minutes/60) + 'h ago';
  if (minutes < 10080) return Math.floor(minutes/1440) + 'd ago';
  return date.toLocaleDateString();
}

function Pill({title, tone, onPress}: {title:string; tone:'pink'|'light'|'mutedPill'; onPress:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}
    style={({pressed})=>[s.actionTarget, pressed && s.pressed]}>
    <View style={[s.pill, s[tone]]}><Text style={[s.pillLabel,tone === 'light' && s.darkText]}>{title}</Text></View>
  </Pressable>;
}

type Props = {
  name:string; kind?:string; stamp?:string; unread:boolean; person?:Person; role?:string; verified?:boolean;
  onOpen?:()=>void; onChat?:()=>void; onProfile?:()=>void; onIgnore?:()=>void;
};

export function NotificationRow({name,kind,stamp,unread,person,role,verified,onOpen,onChat,onProfile,onIgnore}:Props) {
  const [failedPhoto,setFailedPhoto]=useState<string>();
  const fields = Object.entries(person?.profileData ?? {});
  function field(keys:string[]) {
    const value = fields.find(([key])=>keys.includes(key.toLowerCase().replace(/[^a-z0-9]/g,'')))?.[1];
    return Array.isArray(value) ? value.filter(v=>typeof v === 'string').join(' / ') : typeof value === 'string' ? value.trim() : '';
  }
  const identity = [name,role,field(['industry','sector','primarydomain'])].filter(Boolean).join(' · ');
  const titles:Record<string,string> = {
    match:'You matched with ' + identity, message:identity + ' sent you a message',
    like:identity + ' liked your profile', super_like:identity + ' sent you a Super Like',
  };
  const title = titles[kind ?? ''] ?? 'Profile activity from ' + identity;
  const commitment = field(['commitment','availability']);
  const stage = field(['startupstage','investmentstage','stage','stagepreference']);
  const photo = person?.profilePhotoUrl;
  const eventIcon = kind === 'message' ? 'chat' : kind === 'super_like' ? 'star' : kind === 'match' ? 'account-multiple' : kind === 'like' ? 'heart' : 'bell';
  return <View style={s.row}>
    <View accessible={false} style={s.avatarBlock}>
      <View style={[s.avatar,unread && s.unreadRing]}>
        <Text style={s.initials}>{getInitials(name)}</Text>
        {!!photo && failedPhoto !== photo && <Image source={{uri:photo}} resizeMode="cover" style={StyleSheet.absoluteFill} onError={()=>setFailedPhoto(photo)}/>}
      </View>
      <View style={s.eventIcon}><Icon name={eventIcon} size={11} color="white"/></View>
    </View>
    <View style={s.body}>
      <Pressable disabled={!onOpen} accessibilityRole={onOpen ? 'button' : undefined} onPress={onOpen}
        accessibilityLabel={(unread ? 'Unread. ' : '') + title + ((verified ?? person?.isVerified) ? ', identity verified' : '')} style={({pressed})=>pressed && s.pressed}>
        <View style={s.titleRow}><Text style={[s.headline,unread && s.unreadText,{flexShrink:1}]}>{title}</Text>{(verified ?? person?.isVerified) && <VerifiedBadge size={16}/>}</View>
        {!!commitment && <Text style={s.detail}>Commitment: {commitment}</Text>}
        {!!stage && <Text style={s.detail}>Stage: {stage}</Text>}
      </Pressable>
      <View style={s.footer}>
        {onChat && <Pill title="Open Chat" tone="pink" onPress={onChat}/>}
        {onIgnore && <Pill title="Ignore" tone="mutedPill" onPress={onIgnore}/>}
        {onProfile && <Pill title="View Profile" tone="light" onPress={onProfile}/>}
        {!!stamp && <Text style={s.time}>{relativeTime(stamp)}</Text>}
      </View>
    </View>
  </View>;
}

const s=StyleSheet.create({
  header:{flexDirection:'row',alignItems:'center',minHeight:52,marginHorizontal:-8},
  title:{flex:1,textAlign:'center',fontFamily:typography.fonts.display,fontSize:20,color:'#fff'},
  toolbar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#50435D',marginTop:6},
  count:{fontFamily:typography.fonts.medium,fontSize:15,color:'#F0E8F6',flexShrink:1},
  readTarget:{minHeight:44,justifyContent:'center'},readLink:{color:'#E9DFEE',textDecorationLine:'underline',fontSize:13},muted:{opacity:0.55},
  row:{flexDirection:'row',gap:12,paddingTop:17,paddingBottom:7,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#483D54'},
  avatarBlock:{width:52,height:55},avatar:{width:50,height:50,backgroundColor:'#3F2B4F',borderRadius:25,borderWidth:1.5,borderColor:'#886A97',overflow:'hidden',alignItems:'center',justifyContent:'center'},
  unreadRing:{borderColor:'#DF6BEC'},initials:{fontFamily:typography.fonts.bold,fontSize:17,color:'#F3DDF9'},
  eventIcon:{position:'absolute',right:0,bottom:2,width:19,height:19,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:'#7A3FA0',borderWidth:1.5,borderColor:'#21162E'},
  titleRow:{flexDirection:'row',alignItems:'center',gap:4},
  body:{flex:1},headline:{color:'#DCCFE3',fontSize:15,lineHeight:20,fontFamily:typography.fonts.medium},unreadText:{color:'#FFF',fontFamily:typography.fonts.bold},
  detail:{color:'#C1B3CC',fontSize:12,lineHeight:16,marginTop:2},
  footer:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',columnGap:7,marginTop:2},
  actionTarget:{minHeight:44,justifyContent:'center'},pill:{minHeight:24,borderRadius:18,paddingHorizontal:11,paddingVertical:4,justifyContent:'center'},
  pink:{backgroundColor:'#9223B8'},light:{backgroundColor:'#F6EFF8'},mutedPill:{backgroundColor:'#44384F'},
  pillLabel:{fontFamily:typography.fonts.bold,color:'white',fontSize:11},darkText:{color:'#271B33'},
  time:{fontSize:11,color:'#BAACC4',marginLeft:'auto',paddingVertical:6},pressed:{opacity:0.72},
});
