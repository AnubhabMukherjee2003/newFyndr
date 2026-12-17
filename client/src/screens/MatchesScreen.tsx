import React, {useCallback, useRef, useState} from 'react';
import {FlatList, Text, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {browseCache} from '../services/browseCache';
import {useCommunityAvailable} from '../services/capabilities';
import {BrowseRow, ToolButton} from '../components/BrowseControls';
import Screen from '../components/Screen';
import {PeopleFilters} from '../components/PeopleFilters';
import {activeFilterCount, filterOptions, includesPerson,type PeopleQuery} from '../services/peopleQuery';

import {Spinner, form} from '../components/MatchingForm';
import {Match, matching, message} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

export default function MatchesScreen() {
  const community = useCommunityAvailable();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [filters,setFilters]=useState<PeopleQuery>({});
  const [rows, setRows] = useState<Match[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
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
  }, [attempt]));
  const options = React.useMemo(() => filterOptions(rows.map(({receiver}) => ({person: receiver, role: receiver.roleSchema?.roleName}))), [rows]);
  const filtered = !!filters.search?.trim() || activeFilterCount(filters) > 0;
  return <Screen><FlatList keyboardShouldPersistTaps="handled" refreshing={busy && rows.length > 0} onRefresh={() => {if (!busy) refresh();}} contentContainerStyle={form.page} data={rows.filter(r=>includesPerson(r.receiver,r.receiver.roleSchema?.roleName,r.createdAt,filters))} keyExtractor={row => row.id}
    ListHeaderComponent={<View style={{gap: 12}}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
        <Text style={form.title}>Matches</Text><ToolButton icon="refresh" label="Refresh matches" disabled={busy} onPress={refresh}/></View>
      <PeopleFilters options={options} value={filters} onApply={setFilters}/>
      {community && <View style={form.row}><ToolButton icon="chat-outline" label="Chats" caption="Chats" onPress={()=>navigation.navigate('Community',{view:'chats'})}/>
        <ToolButton icon="heart-outline" label="Who liked me" caption="Who liked me" onPress={()=>navigation.navigate('Community',{view:'likes'})}/></View>}
      {!!error && <Text style={form.error}>{error}</Text>}{busy && !rows.length && <Spinner label="Loading matches…"/>}</View>}
    ListEmptyComponent={!busy && !error ? <Text style={form.body}>{filtered?'No matches meet these filters.':'Your matches appear here when you both like each other.'}</Text> : null}
    renderItem={({item}) => <BrowseRow title={item.receiver.name} detail={item.receiver.roleSchema?.roleName} photo={item.receiver.profilePhotoUrl}
      label={'View profile of '+item.receiver.name} onPress={()=>navigation.navigate('UserDetailScreen',{personId:item.receiver.id})}
      trailing={community && <ToolButton icon="chat-outline" emphasized label={'Chat with '+item.receiver.name}
        onPress={()=>navigation.navigate('Conversation',{peer:item.receiver.id,name:item.receiver.name})}/>}/>}/></Screen>;
}
