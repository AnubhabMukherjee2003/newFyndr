// @refresh reset
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {FlatList, StyleSheet, Text, TextInput, View} from 'react-native';
import PeopleEmptyState from '../components/PeopleEmptyState';
import {useFocusEffect, useIsFocused, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {browseCache} from '../services/browseCache';
import {useCommunityAvailable} from '../services/capabilities';
import {ToolButton} from '../components/BrowseControls';
import Screen from '../components/Screen';
import {useAppDialog} from '../components/AppDialog';
import {dailyLimitReached,isPlanRestriction,usePlanUsage} from '../services/planAccess';
import {DailyLimitNotice,DailyUsageSummary} from '../components/DailyLimitNotice';
import MatchModal from '../components/MatchModal';
import {PeopleFilters} from '../components/PeopleFilters';
import {activeFilterCount, feedExperienceBands, filterOptions, includesPerson, type PeopleQuery} from '../services/peopleQuery';
import MainHeader from '../components/MainHeader';
import {useNotifications} from '../components/NotificationCenter';
import DiscoverCard from '../components/DiscoverCard';
import SwipeDeck from '../components/SwipeDeck';
import {Spinner, Action, form} from '../components/MatchingForm';
import {FeedPage, FeedItem, feedProfileParams, matching, message} from '../services/matching';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {MainTabParamList, RootStackParamList} from '../navigation/types';

export default function DiscoverScreen({route, navigation: tabs}: BottomTabScreenProps<MainTabParamList, 'Discover'>) {
  const community = useCommunityAvailable();
  const {matchingVersion} = useNotifications();
  const {showDialog,dialog}=useAppDialog();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {usage,recordSwipe,recordLimit,refresh:refreshUsage}=usePlanUsage(true,matchingVersion);
  const dailyLimit=dailyLimitReached(usage);
  const openPlans=()=>navigation.navigate('PlansScreen');
  const [filters,setFilters]=useState<PeopleQuery>({});
  const bands = feedExperienceBands(filters.years);
  const homeSearch = route.params?.search;
  useEffect(() => {
    if (homeSearch === undefined) return;
    setFilters(current => ({...current, search: homeSearch}));
    tabs.setParams({search: undefined});
  }, [homeSearch, tabs]);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [cards, setCards] = useState(true);
  const focused = useIsFocused();
  const listRef=useRef<FlatList<FeedItem>>(null);
  const searchInputRef=useRef<TextInput>(null);
  const focusSearch=route.params?.focusSearch;
  useEffect(()=>{
    if(!focused||!focusSearch)return;
    listRef.current?.scrollToOffset({offset:0,animated:false});
    const frame=requestAnimationFrame(()=>{
      searchInputRef.current?.focus();
      tabs.setParams({focusSearch:undefined});
    });
    return()=>cancelAnimationFrame(frame);
  },[focused,focusSearch,tabs]);
  const [matchedName, setMatchedName] = useState<string | null>(null);
  const version = useRef(0);
  const locked = useRef(false);
  const firstPage = useRef<FeedPage | null>(null);
  const load = useCallback(async (after?: string | null, force = false) => {
    if (locked.current) return;
    locked.current = true;
    const request = ++version.current;
    setBusy(true);
    setError('');
    try {
      if (!after) {
        const saved = bands ? undefined : browseCache.peek<FeedPage>('feed');
        if (saved !== firstPage.current) {
          setItems(saved?.items ?? []); setCursor(saved?.nextCursor ?? null);
          firstPage.current = saved ?? null;
        }
      }
      const page = await matching.feed(after, force, bands);
      if (request !== version.current) return;
      if (!after && page === firstPage.current) return;
      if (!after) firstPage.current = page;
      setItems(old => {
        if (!after) return page.items;
        const seen = new Set(old.map(row => row.candidate.id));
        return [...old, ...page.items.filter(row => !seen.has(row.candidate.id))];
      });
      setCursor(page.nextCursor);
    } catch (e) {
      if (request === version.current) setError(firstPage.current ? 'Showing the last loaded profiles. ' + message(e) : message(e));
    } finally { if (request === version.current) {locked.current = false; setBusy(false);} }
  }, [bands]);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { version.current++; locked.current = false; };
  }, [load, matchingVersion]));

  function handleActionError(error:unknown){
    if(recordLimit(error)){
      if(!usage)setError(message(error));
    }else if(isPlanRestriction(error)){
      showDialog('Membership limit',message(error),[{text:'Later',style:'cancel'},{text:'View plans',onPress:openPlans}]);
    }else setError(message(error));
  }
  async function interact(action: 'like' | 'pass' | 'super-like', row: FeedItem) {
    if (locked.current || dailyLimit==='swipes' || (dailyLimit==='interests' && action!=='pass')) return;
    const request = ++version.current;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await matching.interact(action, row.candidate.id);
      if (request !== version.current) return;
      recordSwipe(action,result.counted!==false,!!result.matched);
      setItems(old => old.filter(item => item.candidate.id !== row.candidate.id));
      if (result.matched) setMatchedName(row.candidate.name);
      else if(result.pendingMatch)showDialog('Match pending','Both likes are saved. Your match will appear when both members have daily match allowance available.');
    } catch (e) { if (request === version.current) handleActionError(e); }
    finally { if (request === version.current) {locked.current = false; setBusy(false);} }
  }
  const options = React.useMemo(() => filterOptions(items.map(({candidate}) => ({person: candidate, role: candidate.role?.roleName}))), [items]);
  const filtered = !!filters.search?.trim() || activeFilterCount(filters) > 0;
  const visible = React.useMemo(() => items.filter(({candidate}) => includesPerson(candidate,candidate.role?.roleName,candidate.createdAt,filters)),[items,filters]);
  useEffect(() => {
    if (focused && !busy && !error && cursor && visible.length <= 3) void load(cursor);
  }, [focused, busy, error, cursor, visible.length, load]);
  const deck = visible.slice(0, 2).map(({candidate, score}) => ({
    id: candidate.id, name: candidate.name, role: candidate.role?.roleName ?? '',
    image: candidate.profilePhotoUrl ? {uri: candidate.profilePhotoUrl} : null,
    matchPercent: score == null ? undefined : score * 100,
    verified: candidate.isVerified,
  }));
  const activeItem = visible[0];
  const header = <View style={{gap: 12}}>
      <MainHeader style={{paddingHorizontal:0}} onBellPress={community ? () => navigation.navigate('NotificationsScreen') : undefined}>
      {community && <ToolButton icon="undo-variant" label="Rewind last swipe" disabled={busy} onPress={async () => {
        if (locked.current) return; locked.current=true; setBusy(true);
        try {await matching.rewind(); locked.current=false; await Promise.all([load(null,true),refreshUsage()]);}
        catch(e){handleActionError(e);} finally {locked.current=false;setBusy(false);}
      }}/>}
        <ToolButton icon="refresh" label="Refresh Discover" disabled={busy} onPress={()=>{void load(null,true);void refreshUsage();}}/></MainHeader>
      <View style={styles.tools}><View style={{flex:1}}><PeopleFilters searchInputRef={searchInputRef} options={options} value={filters} onApply={setFilters}/></View>
        <ToolButton icon={cards?'view-grid-outline':'cards-outline'} label={cards?'Switch to grid view':'Switch to swipe view'} onPress={()=>setCards(!cards)}/></View>
      <DailyUsageSummary usage={usage}/>
      <DailyLimitNotice usage={usage} onExplorePlans={openPlans}/>
      {!!error && <Text accessibilityLiveRegion="polite" style={form.error}>{error}</Text>}
      {busy && items.length === 0 && <Spinner label="Updating feed…"/>}
    </View>;
  const empty = !busy && !error && !cursor && dailyLimit!=='swipes' ?
      <PeopleEmptyState title={filtered?'No profiles found':'You’re all caught up'}
        description={filtered?'Try another search or clear your filters.':'Check back later for new profiles.'}
        actionLabel={filtered?'Clear search and filters':undefined} onAction={()=>setFilters({})}/> : null;
  const loadMore = <Action title="Load more profiles" disabled={busy} onPress={() => load(cursor)}/>;

  return <Screen>
    {cards ? (
      <View style={styles.swipePage}>
        {header}
        {activeItem ? (
          <View style={styles.deck}>
            <SwipeDeck key={activeItem.candidate.id} data={deck} controlledIndex={0} disabled={busy||dailyLimit==='swipes'} interestsDisabled={dailyLimit==='interests'}
              onSuperLike={community ? () => void interact('super-like', activeItem) : undefined}
              onSwipeLeft={() => void interact('pass', activeItem)} onSwipeRight={() => void interact('like', activeItem)}
              onViewDetails={profile => {
                const selected = items.find(row => row.candidate.id === profile.id);
                if (selected) navigation.navigate('UserDetailScreen', feedProfileParams(selected));
              }}
              renderDetails={profile => {
                const row = items.find(candidate => candidate.candidate.id === profile.id);
                if (!row) return null;
                return <Text style={[form.body, {padding: 14}]}>{row.matchTier === 'BASE'
                  ? 'No match score yet' : Math.round(row.coverage * 100) + '% of matching criteria compared'}</Text>;
              }}/>
          </View>
        ) : (
          <View style={styles.deck}>
            {empty}
            {cursor && loadMore}
          </View>
        )}
      </View>
    ) : (
      <FlatList ref={listRef} keyboardShouldPersistTaps="handled" numColumns={2} initialNumToRender={4} maxToRenderPerBatch={4} windowSize={5}
        columnWrapperStyle={styles.gridRow} contentContainerStyle={styles.page} data={visible}
        refreshing={refreshing} onRefresh={async () => {
          if (locked.current) return;
          setRefreshing(true);
          try {await Promise.all([load(null,true),refreshUsage()]);} finally {setRefreshing(false);}
        }}
        onEndReached={() => {if (!busy && !error && cursor) void load(cursor);}} onEndReachedThreshold={0.3}
        keyExtractor={row => row.candidate.id} ListHeaderComponent={header} ListEmptyComponent={empty}
        renderItem={({item}) => <DiscoverCard verified={item.candidate.isVerified} createdAt={item.candidate.createdAt} name={item.candidate.name} photo={item.candidate.profilePhotoUrl}
          role={item.candidate.role?.roleName} score={item.score}
          onOpen={() => navigation.navigate('UserDetailScreen', feedProfileParams(item))}/>}
        ListFooterComponent={cursor ? loadMore : null}
      />
    )}
    {dialog}
    {matchedName !== null && <MatchModal visible name={matchedName} onClose={() => setMatchedName(null)} onMatches={() => {
      setMatchedName(null);
      navigation.navigate('MainTabNavigator', {screen: 'Matches'});
    }}/>}
  </Screen>;
}

const styles = StyleSheet.create({
  page: {flexGrow: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 16},
  swipePage: {flex: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12, gap: 12},
  deck: {flex: 1, minHeight: 0, overflow: 'hidden'},
  gridRow: {justifyContent: 'space-between'},
  heading: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  tools: {flexDirection:'row',alignItems:'center'},
});
