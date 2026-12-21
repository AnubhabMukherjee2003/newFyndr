import React, {useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import LinearGradient from 'react-native-linear-gradient';
import {getInitials, roleAccent} from '../styles/discoverCard';
import {form} from './MatchingForm';
import {Person, Role} from '../services/matching';
import VerifiedBadge from './VerifiedBadge';

function display(value: unknown): string {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(display).filter(Boolean).join(', ');
  if (typeof value === 'object') return Object.entries(value).map(([k, v]) => k + ': ' + display(v)).join(', ');
  return String(value);
}
export default function PersonCard({person, role, score, coverage, tier, details, availability, onScoreHelp, children}: {
  person: Person; role?: Role | null; score?: number | null; coverage?: number; tier?: 'SCORED' | 'BASE'; details?: boolean; availability?: string; onScoreHelp?:()=>void; children?: React.ReactNode;
}) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const photo = person.profilePhotoUrl;
  const avatar = <View style={[styles.avatar, role && {borderWidth: 1, borderColor: roleAccent(role.roleName)}]}><Text style={form.label}>{getInitials(person.name)}</Text></View>;
  const fields = details ? Object.entries(person.profileData || {}).map(([key, value]) => [key, display(value).trim()]).filter(([, text]) => text.length > 0) : [];
  const normalized = (key:string) => key.toLowerCase().replace(/[^a-z0-9]/g,'');
  const domain = fields.find(([key]) => ['primarydomain','industry','domain','sector'].includes(normalized(key)));
  const schedule = fields.find(([key]) => ['availability','commitment'].includes(normalized(key)));
  const summary = [['Role', role?.roleName], ['Primary domain', domain?.[1]], ['Availability', schedule?.[1] || availability]].filter(([,value])=>!!value);
  if (details) return <View>
    <View style={styles.hero}>
      <Text style={styles.heroInitials}>{getInitials(person.name)}</Text>
      {!!photo && photo !== failedPhoto && <Image source={{uri:photo}} style={StyleSheet.absoluteFill} resizeMode="cover" onError={()=>setFailedPhoto(photo)}/>}
      <LinearGradient colors={['transparent','#30163060','#481641']} locations={[0,0.5,1]} style={StyleSheet.absoluteFill}/>
      <View style={styles.heroCopy}>
        <View style={styles.nameRow}><Text style={styles.heroName}>{person.name}</Text>{person.isVerified && <VerifiedBadge size={25}/>}</View>
        {!!role && <Text style={styles.heroRole}>{role.roleName}</Text>}
        {typeof score === 'number' && <View accessible accessibilityLabel={Math.round(score * 100) + "% match"} style={styles.score}><Text style={styles.scoreNumber}>{Math.round(score * 100)}%</Text><Text style={form.label}>Match</Text></View>}
      </View>
    </View>
    <View style={styles.sheet}>
      <View style={styles.handle}/>
      {person.isVerified && <Text style={[form.label,{color:'#80E1B5'}]}>Identity verified</Text>}
      {children}
      <View style={styles.summary}>{summary.map(([label,value])=><View key={label} style={styles.fact}>
        <Text style={form.body}>{label}</Text><Text style={form.label}>{value || '—'}</Text>
      </View>)}</View>
      {fields.filter(pair=>pair !== domain && pair !== schedule).map(([key, value]) => <View key={key}><Text style={form.body}>{key}</Text><Text style={form.label}>{value}</Text></View>)}
      {!fields.length && <Text style={form.body}>This member hasn’t shared additional profile details yet.</Text>}
      {typeof score!=='number'&&<View style={styles.scoreInfo}>
        <Text style={styles.scoreInfoTitle}>{score===null||tier==='BASE'?'No match score yet':'Match score unavailable'}</Text>
        <Text style={form.body}>{score===null||tier==='BASE'?'Your preferences need comparable answers from this member’s profile.':'Match scores are calculated from comparable answers in both profiles.'}</Text>
      </View>}
      {tier === 'SCORED' && typeof coverage === 'number' && <Text style={form.body}>{Math.round(coverage * 100)}% of matching criteria compared</Text>}
      {onScoreHelp&&<Pressable accessibilityRole="button" accessibilityLabel="How the match score works" onPress={onScoreHelp} style={styles.learn}>
        <Icon name="information-outline" size={19} color="#D7B3ED"/><Text style={styles.learnText}>How the match score works</Text>
      </Pressable>}
    </View>
  </View>;
  return <View style={form.card}>
    {photo && photo !== failedPhoto && <Image source={{uri: photo}} style={styles.photo} resizeMode="cover" accessibilityLabel={person.name} onError={() => setFailedPhoto(photo)}/>}
    <View style={styles.identity}>
      {(!photo || failedPhoto === photo) && avatar}
      <View style={styles.identityText}>
        <View style={styles.nameRow}><Text style={[form.label,{flexShrink:1}]}>{person.name}</Text>{person.isVerified && <VerifiedBadge/>}</View>
        {!!role && <Text style={form.body}>{role.roleName}</Text>}
      </View>
    </View>
    {typeof score === 'number' && <Text style={form.label}>{Math.round(score * 100)}% match</Text>}
    {tier === 'BASE' && <Text style={form.body}>No match score yet</Text>}
    {children}
  </View>;
}
const styles = StyleSheet.create({
  summary:{flexDirection:'row',flexWrap:'wrap',gap:10},
  scoreInfo:{gap:4},
  scoreInfoTitle:{fontFamily:'Inter-Bold',fontSize:14,color:'#EEE5F5'},
  learn:{flexDirection:'row',alignItems:'center',gap:6,minHeight:36},
  learnText:{fontFamily:'Inter-Medium',fontSize:13,color:'#D7B3ED'},
  fact:{flexGrow:1,flexBasis:'27%',gap:4},
  hero:{minHeight:350,aspectRatio:0.95,backgroundColor:'#34273F',borderRadius:20,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  heroInitials:{fontFamily:'ZenDots-Regular',fontSize:54,color:'#D998D3',marginBottom:64},
  heroCopy:{position:'absolute',bottom:42,left:12,right:12,alignItems:'center',gap:6},
  nameRow:{flexDirection:'row',alignItems:'center',gap:5},
  heroName:{flexShrink:1,fontFamily:'Inter-Bold',fontSize:28,color:'#fff',textAlign:'center'},
  heroRole:{color:'#F2D3EB',fontSize:13,textTransform:'uppercase',letterSpacing:1},
  score:{flexDirection:'row',alignItems:'center',gap:8,padding:4,paddingRight:15,borderRadius:28,borderWidth:1,borderColor:'#DD94D0',marginTop:4},
  scoreNumber:{borderWidth:2,borderColor:'#DC95CF',borderRadius:28,minWidth:46,height:46,textAlign:'center',textAlignVertical:'center',lineHeight:42,color:'#fff',fontFamily:'Inter-Bold'},
  sheet:{marginTop:-20,borderRadius:22,backgroundColor:'#1C1728',paddingHorizontal:20,paddingBottom:20,gap:12},
  handle:{alignSelf:'center',marginVertical:12,width:44,height:4,borderRadius:2,backgroundColor:'#B19EB8'},
  identity: {flexDirection: 'row', alignItems: 'center', gap: 12}, identityText: {flex: 1}, fields: {gap: 10, borderTopWidth: 1, borderTopColor: '#45395A', marginTop: 4, paddingTop: 14}, avatar: {width: 52, height: 52, borderRadius: 26, backgroundColor: '#673B8C', alignItems: 'center', justifyContent: 'center'}, photo: {width: '100%', height: 170, borderRadius: 10}});
