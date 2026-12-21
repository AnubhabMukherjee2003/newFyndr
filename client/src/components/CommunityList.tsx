import React, { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { BrowseRow, SearchBox, ToolButton } from './BrowseControls';
import MainHeader from './MainHeader';
import {NotificationHeader, NotificationRow, notificationPage} from './NotificationRow';
import {useNotifications} from './NotificationCenter';
import {browseCache} from '../services/browseCache';
import Screen from './Screen';
import { Action, form } from './MatchingForm';
import api from '../services/api';
import {isPlanRestriction} from '../services/planAccess';
import { watchChat } from '../services/chatSocket';
import { matching, matchedProfileParams, feedProfileParams, message, type FeedPage, type Match, type PublicProfile } from '../services/matching';

type Row = {
  id: string;
  name: string;
  detail: string;
  stamp?: string;
  unread: boolean;
  peer: string;
  available: boolean;
  chat: boolean;
  kind?: string;
  isVerified?: boolean;
};
type Chat = {
  id: string;
  name: string;
  lastMessage: string | null;
  lastAt?: string | null;
  unread: number;
  isVerified?: boolean;
};
type Like = {
  id: string;
  sender: Pick<PublicProfile, 'id' | 'name' | 'isVerified'>;
  superLike: boolean;
};
type Notice = {
  id: string;
  name: string;
  actorId: string;
  kind: string;
  readAt: string | null;
  available: boolean;
  isVerified?: boolean;
  createdAt: string;
};
export default function CommunityList({navigation, view}: {
  navigation: NativeStackScreenProps<RootStackParamList>['navigation'];
  view: 'chats' | 'likes' | 'notices';
}) {
  const notifications = useNotifications();
  const noticeVersion = view === "notices" ? notifications.version : 0;
  const matchingVersion = notifications.matchingVersion;
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [matches, setMatches] = useState<Match[]>(() => browseCache.peek<Match[]>('matches') ?? []);
  useFocusEffect(useCallback(() => {
    let live = true;
    matching.matches().then(list=>{if (live) setMatches(list);}).catch(()=>{});
    return () => {live = false;};
  }, [matchingVersion]));
  const byPeer = React.useMemo(() => new Map(matches.map(row=>[row.receiver.id,row])), [matches]);
  const feed = view === 'notices' ? browseCache.peek<FeedPage>('feed') : undefined;
  const feedPeers = React.useMemo(() => new Map(feed?.items.map(({candidate})=>[candidate.id,candidate])), [feed]);
  const [planLocked,setPlanLocked]=useState(false);
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<Row[]>([]),
    [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(''),
    [revision, setRevision] = useState(0);
  const load = useCallback(
    async (before?: string) => {
      if (view === 'chats') {
        const list = await api.request<Chat[]>('/api/community/conversations');
        return {
          items: list.map(r => ({
            id: r.id,
            peer: r.id,
            name: r.name,
            isVerified:r.isVerified,
            stamp: r.lastAt ? new Date(r.lastAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : undefined,
            detail: r.unread
              ? r.unread + ' unread · ' + (r.lastMessage || '')
              : r.lastMessage || 'Start a conversation',
            unread: r.unread > 0,
            available: true,
            chat: true,
          })),
          next: null,
        };
      }
      if (view === 'likes') {
        const data = await api.request<{ items: Like[] }>(
          '/api/community/likes',
        );
        return {
          items: data.items.map(r => ({
            id: r.id,
            peer: r.sender.id,
            name: r.sender.name,
            isVerified:r.sender.isVerified,
            detail: r.superLike ? 'Sent a Super Like' : 'Liked your profile',
            unread: false,
            available: true,
            chat: false,
          })),
          next: null,
        };
      }
      const data = await api.request<{ items: Notice[]; next: string | null }>(
        '/api/community/notices' +
          (before ? '?before=' + encodeURIComponent(before) : ''),
      );
      return {
        items: data.items.map(r => ({
          id: r.id,
          peer: r.actorId,
          name: r.name,
          isVerified:r.isVerified,
          detail: '',
          stamp: r.createdAt,
          unread: !r.readAt,
          available: r.available,
          kind: r.kind,
          chat: r.kind === 'message',
        })),
        next: data.next,
      };
    },
    [view],
  );
  useFocusEffect(
    useCallback(() => {
      let live = true;
      setBusy(true);
      setError('');setPlanLocked(false);
      const refresh = async () => {
        try {
          const page = await load();
          if (live) {setRows(page.items); setNext(page.next); setError('');}
        } catch (e) {
          if (live) {setError(message(e));setPlanLocked(view==='likes' && isPlanRestriction(e));if(view==='likes')setRows([]);}
        } finally {
          if (live) setBusy(false);
        }
      };
      const stop = view === 'chats' ? watchChat(refresh) : undefined;
      if (!stop) void refresh();
      return () => { live = false; stop?.(); };
    }, [load, revision, view, noticeVersion, matchingVersion]),
  );
  async function more() {
    if (!next || busy) return;
    setBusy(true);
    try {
      const page = await load(next);
      setRows(old => [
        ...old,
        ...page.items.filter(r => !old.some(v => v.id === r.id)),
      ]);
      setNext(page.next);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function mark(ids: string[]) {
    await api.request('/api/community/notices/read', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });
    setRows(old =>
      old.map(r => (ids.includes(r.id) ? { ...r, unread: false } : r)),
    );
    notifications.refresh();
  }
  async function open(r: Row, destination: 'chat' | 'profile' = r.chat ? 'chat' : 'profile') {
    try {
      if (view === 'notices' && r.unread) await mark([r.id]);
      if (!r.available) return;
      if (destination === 'chat')
        navigation.navigate('MessagesScreen', { peer: r.peer, name: r.name });
      else {
        const match=byPeer.get(r.peer);
        const candidate=browseCache.peek<FeedPage>('feed')?.items.find(item=>item.candidate.id===r.peer);
        const canRespond=!match&&(view==='likes'||(view==='notices'&&(r.kind==='like'||r.kind==='super_like')));
        navigation.navigate('UserDetailScreen',{
          ...(match?matchedProfileParams(match):candidate?feedProfileParams(candidate):{personId:r.peer}),
          fromFeed:canRespond,
        });
      }
    } catch (e) {
      setError(message(e));
    }
  }
  const unreadIds = view === 'notices' ? rows.filter(row => row.unread).map(row => row.id) : [];
  async function markShown() {
    try {
      for (let start = 0; start < unreadIds.length; start += 100) {
        await mark(unreadIds.slice(start, start + 100));
      }
    } catch (e) { setError(message(e)); }
  }
  const title =
    view === 'likes'
      ? 'Who liked me'
      : view === 'chats'
      ? 'Chats'
      : 'Notifications';
  return (
    <Screen>
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={view === 'chats' ? rows.filter(row =>
          (!unreadOnly || row.unread) && (row.name + ' ' + row.detail).toLowerCase().includes(query.trim().toLowerCase())
        ) : rows}
        keyExtractor={r => r.id}
        contentContainerStyle={view === 'notices' ? notificationPage : form.page}
        refreshing={busy}
        onRefresh={() => setRevision(r => r + 1)}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {view === 'notices' ? <NotificationHeader count={rows.length} hasMore={!!next}
              onBack={()=>navigation.goBack()} onRead={unreadIds.length ? markShown : undefined}/> : view === 'chats' ? <MainHeader style={{paddingHorizontal:0}} showBack onBackPress={()=>navigation.goBack()}
              onBellPress={()=>navigation.push('NotificationsScreen')}/> : <View style={form.row}>
              <ToolButton
                icon="arrow-left"
                label="Back"
                onPress={() => navigation.goBack()}
              />
              <Text style={form.title}>{title}</Text>
            </View>}
            {view === 'chats' && <View style={form.row}><View style={{flex:1}}>
              <SearchBox value={query} onChange={setQuery} placeholder="Search chats"/>
              </View><ToolButton icon="filter-outline" label="Filter unread conversations" active={unreadOnly} onPress={()=>setUnreadOnly(!unreadOnly)}/>
            </View>}
            {view === 'likes' && !busy && !error && (
              <Text style={form.body}>
                {rows.length} incoming {rows.length === 1 ? 'like' : 'likes'}
              </Text>
            )}
            {!!error && (
              <>
                <Text style={form.error}>{error}</Text>
                <Action
                  title={planLocked?"View plans":"Try again"}
                  onPress={() => planLocked?navigation.navigate('PlansScreen'):setRevision(n => n + 1)}
                />
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          !busy && !error ? (
            <Text style={form.body}>
              {view === 'likes'
                ? 'Incoming likes appear here.'
                : view === 'chats'
                ? (query.trim() || unreadOnly)
                  ? 'No conversations match your search.'
                  : 'Chat opens when you both like each other.'
                : 'You’re all caught up.'}
            </Text>
          ) : null
        }
        renderItem={({ item }) => {
          const match = byPeer.get(item.peer);
          if (view === 'notices') {
            const candidate = feedPeers.get(item.peer);
            const person = item.available ? match?.receiver ?? candidate : undefined;
            return <NotificationRow name={item.name} kind={item.kind} stamp={item.stamp} unread={item.unread}
              person={person} verified={item.available ? item.isVerified ?? person?.isVerified : false} role={person ? match?.receiver.roleSchema?.roleName ?? candidate?.role?.roleName : undefined}
              onOpen={item.available || item.unread ? ()=>open(item) : undefined}
              onChat={item.available && (item.chat || item.kind === 'match') && match ? ()=>open(item,'chat') : undefined}
              onProfile={item.available ? ()=>open(item,'profile') : undefined}
              onIgnore={item.available && item.unread && (item.kind === 'like' || item.kind === 'super_like')
                ? ()=>mark([item.id]).catch(e=>setError(message(e))) : undefined}/>;
          }
          return (
          <BrowseRow
            photo={byPeer.get(item.peer)?.receiver.profilePhotoUrl}
            title={item.name}
            verified={item.available ? item.isVerified ?? match?.receiver.isVerified : false}
            detail={item.detail}
            unread={item.unread}
            stamp={item.stamp}
            label={
              item.name +
              ', ' +
              item.detail +
              (item.available
                ? item.chat
                  ? ', open chat'
                  : ', view profile'
                : item.unread
                ? ', mark read'
                : '')
            }
            onPress={
              item.available || item.unread ? () => open(item) : undefined
            }
          />
          );
        }}
        ListFooterComponent={
          next ? (
            <Action
              title="Earlier notifications"
              disabled={busy}
              onPress={more}
            />
          ) : null
        }
      />
    </Screen>
  );
}
