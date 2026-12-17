import React, { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { BrowseRow, SearchBox, ToolButton } from '../components/BrowseControls';
import Screen from '../components/Screen';
import { Action, form } from '../components/MatchingForm';
import api from '../services/api';
import { watchChat } from '../services/chatSocket';
import { message, type PublicProfile } from '../services/matching';

type Row = {
  id: string;
  name: string;
  detail: string;
  unread: boolean;
  peer: string;
  available: boolean;
  chat: boolean;
};
type Chat = {
  id: string;
  name: string;
  lastMessage: string | null;
  unread: number;
};
type Like = {
  id: string;
  sender: Pick<PublicProfile, 'id' | 'name'>;
  superLike: boolean;
};
type Notice = {
  id: string;
  name: string;
  actorId: string;
  kind: string;
  readAt: string | null;
  available: boolean;
  createdAt: string;
};
const noticeText: Record<string, string> = {
  match: 'You matched',
  like: 'Liked your profile',
  super_like: 'Sent a Super Like',
  message: 'Sent a message',
};

export default function CommunityScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Community'>) {
  const { view } = route.params;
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
            detail: r.unread
              ? r.unread + ' unread Â· ' + (r.lastMessage || '')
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
          detail:
            (noticeText[r.kind] || 'Profile activity') +
            ' Â· ' +
            new Date(r.createdAt).toLocaleDateString(),
          unread: !r.readAt,
          available: r.available,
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
      setError('');
      const refresh = async () => {
        try {
          const page = await load();
          if (live) {setRows(page.items); setNext(page.next); setError('');}
        } catch (e) {
          if (live) setError(message(e));
        } finally {
          if (live) setBusy(false);
        }
      };
      const stop = view === 'chats' ? watchChat(refresh) : undefined;
      if (!stop) void refresh();
      return () => { live = false; stop?.(); };
    }, [load, revision, view]),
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
  }
  async function open(r: Row) {
    try {
      if (view === 'notices' && r.unread) await mark([r.id]);
      if (!r.available) return;
      if (r.chat)
        navigation.navigate('Conversation', { peer: r.peer, name: r.name });
      else
        navigation.navigate('UserDetailScreen', {
          personId: r.peer,
          fromFeed: view === 'likes',
        });
    } catch (e) {
      setError(message(e));
    }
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
        data={
          view === 'chats' && query.trim()
            ? rows.filter(r =>
                (r.name + ' ' + r.detail)
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()),
              )
            : rows
        }
        keyExtractor={r => r.id}
        contentContainerStyle={form.page}
        refreshing={busy}
        onRefresh={() => setRevision(r => r + 1)}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={form.row}>
              <ToolButton
                icon="arrow-left"
                label="Back"
                onPress={() => navigation.goBack()}
              />
              <Text style={form.title}>{title}</Text>
            </View>
            {view === 'chats' && (rows.length > 0 || !!query) && (
              <SearchBox
                value={query}
                onChange={setQuery}
                placeholder="Search chats"
              />
            )}
            {view === 'likes' && !busy && !error && (
              <Text style={form.body}>
                {rows.length} incoming {rows.length === 1 ? 'like' : 'likes'}
              </Text>
            )}
            {view === 'notices' && rows.some(r => r.unread) && (
              <Action
                title="Mark shown notifications read"
                onPress={() =>
                  mark(
                    rows
                      .filter(r => r.unread)
                      .slice(0, 100)
                      .map(r => r.id),
                  ).catch(e => setError(message(e)))
                }
              />
            )}
            {!!error && (
              <>
                <Text style={form.error}>{error}</Text>
                <Action
                  title="Try again"
                  onPress={() => setRevision(n => n + 1)}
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
                ? query.trim()
                  ? 'No conversations match your search.'
                  : 'Chat opens when you both like each other.'
                : 'Youâ€™re all caught up.'}
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <BrowseRow
            title={item.name}
            detail={item.detail}
            unread={item.unread}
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
        )}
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
