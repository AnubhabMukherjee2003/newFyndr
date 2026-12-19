import React, {useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import VerifiedBadge from './VerifiedBadge';
import {getInitials} from '../styles/discoverCard';
import {typography} from '../styles/tokens';

type Props = {
  name: string;
  photo?: string | null;
  role?: string;
  score?: number | null;
  onOpen: () => void;
  onChat?: () => void;
  matched?: boolean;
  verified?: boolean;
  createdAt?: string;
};

export default function DiscoverCard({name, photo, role, score, onOpen, onChat, matched, createdAt, verified}: Props) {
  const [failed, setFailed] = useState<string>();
  const percent = typeof score === 'number' ? Math.round(score * 100) + '% match' : '';
  const age = createdAt ? Date.now() - Date.parse(createdAt) : NaN;
  const isNew = age >= 0 && age < 7 * 86400000;
  return <View style={[s.card, matched && s.matchBorder]}>
    <Pressable accessibilityRole="button" accessibilityLabel={['View profile', name, verified?'Identity verified':'', role, percent].filter(Boolean).join(', ')}
      onPress={onOpen} style={({pressed}) => [s.portrait, pressed && s.pressed]}>
      <Text style={s.initials}>{getInitials(name)}</Text>
      {!!photo && failed !== photo && <Image source={{uri:photo}} resizeMethod="resize" resizeMode="cover"
        style={StyleSheet.absoluteFill} onError={() => setFailed(photo)}/>}
      <LinearGradient pointerEvents="none" colors={['transparent','#22133240','#481541F5']}
        locations={[0,0.48,1]} style={StyleSheet.absoluteFill}/>
      {isNew && <View style={s.newBadge}><Text style={s.badgeText}>NEW</Text></View>}
      {!!percent && <View style={[s.score, isNew && {top:35}, matched && s.ribbon]}><Text style={s.badgeText}>{percent}</Text></View>}
      <View style={s.caption}>
        {!!role && <View style={s.role}><Text style={s.roleText} numberOfLines={1}>{role}</Text></View>}
        <View style={s.nameRow}><Text style={s.name} numberOfLines={2}>{name}</Text>{verified && <VerifiedBadge size={17}/>}</View>
      </View>
    </Pressable>
    {onChat && <Pressable accessibilityRole="button" accessibilityLabel={'Chat with ' + name} onPress={onChat} style={s.chat}>
      <Icon name="chat-outline" size={18} color="#fff"/>
    </Pressable>}
  </View>;
}
const s = StyleSheet.create({
  card:{width:'48.5%',borderRadius:17,overflow:'hidden',backgroundColor:'#352641'},
  matchBorder:{borderWidth:2,borderColor:'#D989C9',borderRadius:22},
  portrait:{width:'100%',aspectRatio:0.88,alignItems:'center',justifyContent:'center'},
  initials:{color:'#E4B7E0',fontFamily:typography.fonts.display,fontSize:34,marginBottom:28},
  score:{position:'absolute',top:8,left:8,borderRadius:9,paddingHorizontal:9,paddingVertical:4,backgroundColor:'#482046'},
  newBadge:{position:'absolute',top:8,left:8,backgroundColor:'#4B1747',borderRadius:7,borderColor:'#D895CB',borderWidth:1,paddingHorizontal:10,paddingVertical:2},
  ribbon:{alignSelf:'center',left:undefined,top:0,paddingHorizontal:12,borderTopLeftRadius:0,borderTopRightRadius:0,backgroundColor:'#874479'},
  badgeText:{color:'#FADBF5',fontFamily:typography.fonts.bold,fontSize:11},
  caption:{position:'absolute',bottom:12,left:8,right:8,alignItems:'center',gap:5},
  role:{maxWidth:'100%',borderRadius:20,backgroundColor:'#382736DD',paddingVertical:3,paddingHorizontal:10},
  roleText:{color:'#F7EAF7',fontSize:12},
  nameRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,maxWidth:'100%'},
  name:{flexShrink:1,fontFamily:typography.fonts.bold,fontSize:17,color:'white',textAlign:'center'},
  chat:{position:'absolute',top:0,right:0,width:44,height:44,borderBottomLeftRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:'#26152BCC'},
  pressed:{opacity:0.8},
});
