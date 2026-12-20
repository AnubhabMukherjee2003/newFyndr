import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {dailyLimitReached,dailyResetLabel,isFreeUsage,type Entitlements} from '../services/planAccess';

export function DailyLimitNotice({usage,onExplorePlans}:{usage:Entitlements|null;onExplorePlans:()=>void}) {
  const limit=dailyLimitReached(usage);
  if(!usage || !limit)return null;
  const swipes=limit==='swipes';
  const matches=limit==='matches';
  return <View style={s.card} accessibilityLiveRegion="polite">
    <View style={s.row}>
      <View style={s.icon}><Icon name="clock-outline" size={23} color="#E7B2F5"/></View>
      <View style={s.copy}>
        <Text style={s.title}>{swipes?'That’s all for today':matches?'You’ve reached today’s match limit':'You’ve used today’s likes'}</Text>
        <Text style={s.body}>{swipes?'Your daily swipe limit has been reached.':matches?'Mutual likes will become matches when both members have allowance again.':'You can still pass profiles using your remaining swipes.'}</Text>
        <Text style={s.reset}>Resets {dailyResetLabel(usage)}</Text>
      </View>
    </View>
    {isFreeUsage(usage) && <Pressable accessibilityRole="button" accessibilityLabel="Explore plans to continue"
      onPress={onExplorePlans} style={({pressed})=>[s.action,pressed&&s.pressed]}>
      <Text style={s.actionText}>Explore plans</Text>
      <Icon name="chevron-right" size={19} color="#FFF"/>
    </Pressable>}
  </View>;
}

export function DailyUsageSummary({usage}:{usage:Entitlements|null}) {
  if(!usage || !isFreeUsage(usage) || dailyLimitReached(usage))return null;
  const parts=[
    usage.swipesRemaining===null?null:`${usage.swipesRemaining} swipe${usage.swipesRemaining===1?'':'s'} left today`,
    usage.interestsRemaining===null?null:`${usage.interestsRemaining} like${usage.interestsRemaining===1?'':'s'} left`,
    usage.matchesRemaining==null?null:`${usage.matchesRemaining} match${usage.matchesRemaining===1?'':'es'} left`,
  ].filter(Boolean);
  return parts.length?<Text style={s.summary}>{parts.join(' · ')}</Text>:null;
}

const s=StyleSheet.create({
  card:{backgroundColor:'#261E36',borderColor:'#634776',borderWidth:1,borderRadius:14,padding:14,gap:12},
  row:{flexDirection:'row',alignItems:'flex-start',gap:11},
  icon:{width:38,height:38,borderRadius:12,backgroundColor:'#422A50',alignItems:'center',justifyContent:'center'},
  copy:{flex:1,gap:4},
  title:{fontFamily:'Inter-Bold',fontSize:15,color:'#FFF'},
  body:{fontFamily:'Inter-Regular',fontSize:12,lineHeight:18,color:'#E0D7E7'},
  reset:{fontFamily:'Inter-Medium',fontSize:12,color:'#CBB2E4'},
  action:{minHeight:42,borderRadius:10,backgroundColor:'#7543A8',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
  actionText:{fontFamily:'Inter-Bold',fontSize:13,color:'#FFF'},
  pressed:{opacity:0.82},
  summary:{fontFamily:'Inter-Medium',fontSize:12,color:'#C2B3D2',paddingHorizontal:4},
});
