import React, {useCallback, useEffect, useRef, useState} from 'react';
import {FlatList, Pressable, StyleSheet, useWindowDimensions, Text, View} from 'react-native';
import {useFocusEffect, useIsFocused, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {browseCache} from '../services/browseCache';
import Screen from '../components/Screen';
import MatchModal from '../components/MatchModal';
import DiscoverCard from '../components/DiscoverCard';
import SwipeDeck from '../components/SwipeDeck';
import {Action, form} from '../components/MatchingForm';
import {FeedPage, FeedItem, feedProfileParams, matching, message} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

export default function DiscoverScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [cards, setCards] = useState(false);
  const {height} = useWindowDimensions();
  const focused = useIsFocused();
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
        const saved = browseCache.peek<FeedPage>('feed');
        if (saved !== firstPage.current) {
          setItems(saved?.items ?? []); setCursor(saved?.nextCursor ?? null);
          firstPage.current = saved ?? null;
        }
      }
      const page = await matching.feed(after, force);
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
  }, []);
  useFocusEffect(useCallback(() => {
    void load();
    return () => { version.current++; locked.current = false; };
  }, [load]));
  useEffect(() => {
    if (focused && !busy && !error && cursor && items.length <= 3) void load(cursor);
  }, [focused, busy, error, cursor, items.length, load]);
  async function interact(action: 'like' | 'pass', row: FeedItem) {
    if (locked.current) return;
    const request = ++version.current;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await matching.interact(action, row.candidate.id);
      if (request !== version.current) return;
      setItems(old => old.filter(item => item.candidate.id !== row.candidate.id));
      if (action === 'like' && result.matched) setMatchedName(row.candidate.name);
    } catch (e) { if (request === version.current) setError(message(e)); }
    finally { if (request === version.current) {locked.current = false; setBusy(false);} }
  }
  const deck = items.slice(0, 2).map(({candidate, score}) => ({
    id: candidate.id, name: candidate.name, role: candidate.role?.roleName ?? '',
    image: candidate.profilePhotoUrl ? {uri: candidate.profilePhotoUrl} : null,
    matchPercent: score == null ? undefined : score * 100,
  }));
  return <Screen><FlatList key={cards ? 'swipe' : 'grid'} numColumns={cards ? 1 : 2}
    columnWrapperStyle={cards ? undefined : styles.gridRow} contentContainerStyle={styles.page} data={cards ? items.slice(0, 1) : items}
    refreshing={refreshing} onRefresh={async () => {
      if (locked.current) return;
      setRefreshing(true);
      try {await load(null, true);} finally {setRefreshing(false);}
    }}
    onEndReached={() => {if (!cards && !busy && !error && cursor) void load(cursor);}} onEndReachedThreshold={0.3}
    keyExtractor={row => row.candidate.id} ListHeaderComponent={<View style={{gap: 12}}>
      <View style={styles.heading}><Text style={form.title}>Discover</Text>
        <Action title="Refresh" disabled={busy} onPress={() => load(null, true)}/></View>
      <View style={styles.modes}>
        {(['Grid', 'Swipe'] as const).map(mode => {
          const swipe = mode === 'Swipe';
          return <Pressable key={mode} accessibilityRole="button" accessibilityState={{selected: cards === swipe}}
            onPress={() => setCards(swipe)} style={[styles.mode, cards === swipe && styles.selected]}>
            <Text style={form.buttonText}>{mode}</Text>
          </Pressable>;
        })}
      </View>
      {!!error && <Text accessibilityLiveRegion="polite" style={form.error}>{error}</Text>}
      {busy && items.length === 0 && <Text style={form.body}>Updating feed…</Text>}
    </View>}
    ListEmptyComponent={!busy && !error && !cursor ? <Text style={form.body}>You’re caught up. Check back for more profiles.</Text> : null}
    renderItem={({item}) => cards ? (
      <View style={{height: Math.max(360, Math.min(620, height * 0.66))}}>
        <SwipeDeck key={item.candidate.id} data={deck} controlledIndex={0} disabled={busy}
          onSwipeLeft={() => void interact('pass', item)} onSwipeRight={() => void interact('like', item)}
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
    ) : <DiscoverCard item={item} disabled={busy}
      onOpen={() => navigation.navigate('UserDetailScreen', feedProfileParams(item))}
      onPass={() => void interact('pass', item)} onLike={() => void interact('like', item)}/>}
    ListFooterComponent={cursor && (!cards || !items.length) ? <Action title="Load more profiles" disabled={busy} onPress={() => load(cursor)}/> : null}/>
    {matchedName !== null && <MatchModal visible name={matchedName} onClose={() => setMatchedName(null)} onMatches={() => {
      setMatchedName(null);
      navigation.navigate('MainTabNavigator', {screen: 'Matches'});
    }}/>}
  </Screen>;
}

const styles = StyleSheet.create({
  page: {paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 16},
  gridRow: {justifyContent: 'space-between'},
  heading: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  modes: {flexDirection: 'row', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.07)', padding: 3},
  mode: {flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10},
  selected: {backgroundColor: '#7930B2'},
});
