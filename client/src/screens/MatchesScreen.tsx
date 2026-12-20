import React, {useCallback, useRef, useState} from 'react';
import {FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import LinearGradient from 'react-native-linear-gradient';
import api from '../services/api';
import {dailyLimitReached,isFreeUsage,isPlanRestriction,usePlanUsage} from '../services/planAccess';
import {DailyLimitNotice} from '../components/DailyLimitNotice';
import {watchChat} from '../services/chatSocket';
import {browseCache} from '../services/browseCache';
import {useCommunityAvailable} from '../services/capabilities';
import MainHeader from '../components/MainHeader';
import {useNotifications} from '../components/NotificationCenter';
import DiscoverCard from '../components/DiscoverCard';
import PeopleEmptyState from '../components/PeopleEmptyState';
import {ToolButton} from '../components/BrowseControls';
import Screen from '../components/Screen';
import {PeopleFilters} from '../components/PeopleFilters';
import {activeFilterCount, filterOptions, includesPerson,type PeopleQuery} from '../services/peopleQuery';

import {Spinner, form} from '../components/MatchingForm';
import {Match, matchedProfileParams, matching, message} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

export default function MatchesScreen() {
  const community = useCommunityAvailable();
  const {matchingVersion} = useNotifications();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [filters,setFilters]=useState<PeopleQuery>({});
  const [rows, setRows] = useState<Match[]>([]);
  const [busy, setBusy] = useState(true);
  const {usage}=usePlanUsage(!busy&&rows.length===0,matchingVersion);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [likesLocked,setLikesLocked]=useState(false);
  const [likes, setLikes] = useState<number>();
  const [unread, setUnread] = useState<number>();
  useFocusEffect(useCallback(() => {
    if (!community) return;
    let live = true;
    api.request<{count:number}>('/api/community/likes')
      .then(data => {if(live){setLikes(data.count);setLikesLocked(false);}}).catch(e => {if(live){setLikes(undefined);setLikesLocked(isPlanRestriction(e));}});
    const stop = watchChat(async () => {
      try {
        const chats = await api.request<{unread:number}[]>('/api/community/conversations');
        if (live) setUnread(chats.reduce((sum, chat) => sum + chat.unread, 0));
      } catch { if (live) setUnread(undefined); }
    });
    return () => {live = false; stop();};
  }, [community, attempt, matchingVersion]));
  const forceRefresh = useRef(false);
  function refresh() {forceRefresh.current = true; setAttempt(a => a + 1);}
  useFocusEffect(useCallback(() => {
    let live = true;
    setBusy(true);
    setError('');
    const saved = browseCache.peek<Match[]>('matches');
    setRows(saved ?? []);
    const force = forceRefresh.current;
    forceRefresh.current = false;
    matching.matches(force).then(list => {if (live) setRows(list);}).catch(e => {if (live) setError(saved ? 'Showing saved matches. ' + message(e) : message(e));})
      .finally(() => {if (live) setBusy(false);});
    return () => {live = false;};
  }, [attempt, matchingVersion]));
  const options = React.useMemo(() => filterOptions(rows.map(({receiver}) => ({person: receiver, role: receiver.roleSchema?.roleName}))), [rows]);
  const filtered = !!filters.search?.trim() || activeFilterCount(filters) > 0;
  const visible=rows.filter(r=>includesPerson(r.receiver,r.receiver.roleSchema?.roleName,r.createdAt,filters));
  return <Screen><FlatList numColumns={2} columnWrapperStyle={{justifyContent:'space-between'}} keyboardShouldPersistTaps="handled" refreshing={busy && rows.length > 0} onRefresh={() => {if (!busy) refresh();}} contentContainerStyle={[form.page,{flexGrow:1}]} data={visible} keyExtractor={row => row.id}
    ListHeaderComponent={<View style={{gap: 12}}><MainHeader style={{paddingHorizontal:0}} onBellPress={community ? () => navigation.navigate('NotificationsScreen') : undefined}>
      <ToolButton icon="refresh" label="Refresh matches" disabled={busy} onPress={refresh}/></MainHeader>
      <PeopleFilters options={options} value={filters} onApply={setFilters}/>
      {community && <View style={styles.shortcutRow}>
        <MatchShortcut icon={likesLocked?"lock":"heart"} title={likesLocked?"Unlock likes":"Likes"} count={likes} onPress={()=>likesLocked?navigation.navigate('PlansScreen'):navigation.navigate('ChatListsScreen',{view:'likes'})}/>
        <MatchShortcut icon="chat" title="Connect" count={unread} hint="unread messages" onPress={()=>navigation.navigate('ChatListsScreen')}/>
      </View>}
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={form.title}>Your matches</Text><Text style={[form.title,{color:'#DF89D7'}]}>{filtered?visible.length+' of '+rows.length:rows.length}</Text></View>
      {!!error && <Text style={form.error}>{error}</Text>}{busy && !rows.length && <Spinner label="Loading matches…"/>}</View>}
    ListEmptyComponent={!busy && !error ? <View style={{gap:12}}>
      {!filtered&&isFreeUsage(usage)&&dailyLimitReached(usage) && <DailyLimitNotice usage={usage} onExplorePlans={()=>navigation.navigate('PlansScreen')}/>}
      <PeopleEmptyState title={filtered?'No matches found':'No matches yet'}
        description={filtered?'Try another search or clear your filters.':'Explore profiles and send a like. Your mutual matches will appear here.'}
        actionLabel={filtered?'Clear search and filters':'Discover people'}
        onAction={()=>filtered?setFilters({}):navigation.navigate('MainTabNavigator',{screen:'Discover'})}/>
    </View> : null}
    renderItem={({item}) => <DiscoverCard matched verified={item.receiver.isVerified} score={item.score} name={item.receiver.name} role={item.receiver.roleSchema?.roleName}
      photo={item.receiver.profilePhotoUrl} onOpen={()=>navigation.navigate('UserDetailScreen',matchedProfileParams(item))}
      onChat={community ? ()=>navigation.navigate('MessagesScreen',{peer:item.receiver.id,name:item.receiver.name}) : undefined}/>}/></Screen>;
}

function MatchShortcut({icon,title,count,hint,onPress}:{icon:string;title:string;count?:number;hint?:string;onPress:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, count, hint].filter(value=>value !== undefined).join(" ")} onPress={onPress} style={styles.shortcut}>
    <View style={styles.ring}><LinearGradient colors={icon === 'heart' ? ['#B99CAE','#49384C'] : ['#DE94AE','#70496F']} style={styles.disc}>
      <Icon name={icon} size={23} color="white"/>
    </LinearGradient></View>
    <Text style={styles.caption}>{title} {count ?? "—"}</Text>
  </Pressable>;
}
const styles=StyleSheet.create({
  shortcutRow:{flexDirection:'row',gap:18,marginVertical:4},
  shortcut:{alignItems:'center',gap:5},
  ring:{borderWidth:1.5,borderColor:'#E6CFE7',padding:3,borderRadius:30},
  disc:{width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center'},
  caption:{color:'#EEE0EE',fontSize:13,fontFamily:'Inter-Regular'},
});
