import React, { useCallback, useRef, useState } from 'react';
import { AppState, FlatList, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { ToolButton } from '../components/BrowseControls';
import Screen from '../components/Screen';
import { Action, Field, form } from '../components/MatchingForm';
import api from '../services/api';
import { message } from '../services/matching';

type Msg = {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
  readAt: string | null;
};
type Page = { items: Msg[]; next: string | null };
export default function ConversationScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Conversation'>) {
  const path =
    '/api/community/conversations/' + encodeURIComponent(route.params.peer);
  const [rows, setRows] = useState<Msg[]>([]),
    [next, setNext] = useState<string | null>(null),
    [text, setText] = useState('');
  const [error, setError] = useState(''),
    [sending, setSending] = useState(false),
    [revision, setRevision] = useState(0);
  const key = useRef<{ body: string; value: string } | undefined>(undefined);
  const pages = useRef(false),
    sendLock = useRef(false),
    older = useRef(false);
  function merge(items: Msg[]) {
    setRows(old => {
      const map = new Map(old.map(m => [m.id, m]));
      items.forEach(m => map.set(m.id, m));
      return [...map.values()].sort(
        (a, b) =>
          b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
      );
    });
  }
  const mark = useCallback(
    async (items: Msg[]) => {
      const ids = items.filter(m => !m.mine && !m.readAt).map(m => m.id);
      if (ids.length)
        await api.request(path + '/read', {
          method: 'POST',
          body: JSON.stringify({ ids }),
        });
    },
    [path],
  );
  useFocusEffect(
    useCallback(() => {
      let live = true,
        pending = false;
      async function refresh() {
        if (pending || AppState.currentState === 'background') return;
        pending = true;
        try {
          const page = await api.request<Page>(path + '/messages');
          if (live) {
            merge(page.items);
            if (!pages.current) setNext(page.next);
            setError('');
            await mark(page.items);
          }
        } catch (e) {
          if (live) setError(message(e));
        } finally {
          pending = false;
        }
      }
      void refresh();
      const timer = setInterval(refresh, 6000);
      return () => {
        live = false;
        clearInterval(timer);
      };
    }, [path, revision, mark]),
  );
  async function previous() {
    if (!next || older.current) return;
    older.current = true;
    try {
      const page = await api.request<Page>(
        path + '/messages?before=' + encodeURIComponent(next),
      );
      pages.current = true;
      merge(page.items);
      setNext(page.next);
      await mark(page.items);
    } catch (e) {
      setError(message(e));
    } finally {
      older.current = false;
    }
  }
  async function send() {
    const body = text.trim();
    if (!body || sendLock.current) return;
    sendLock.current = true;
    setSending(true);
    setError('');
    if (key.current?.body !== body)
      key.current = {
        body,
        value:
          Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
      };
    try {
      const saved = await api.request<Msg>(path + '/messages', {
        method: 'POST',
        body: JSON.stringify({ body, clientKey: key.current.value }),
      });
      merge([saved]);
      setText('');
      key.current = undefined;
    } catch (e) {
      setError(message(e));
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }
  return (
    <Screen>
      <View style={{ flex: 1, padding: 16, gap: 10 }}>
        <View style={form.row}>
          <ToolButton
            icon="arrow-left"
            label="Back"
            onPress={() => navigation.goBack()}
          />
          <Text style={form.label}>{route.params.name}</Text>
        </View>
        {!!error && (
          <View>
            <Text style={form.error}>{error}</Text>
            <Action title="Retry" onPress={() => setRevision(n => n + 1)} />
          </View>
        )}
        <FlatList
          inverted
          data={rows}
          keyExtractor={m => m.id}
          contentContainerStyle={{ gap: 8 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <View
              style={[
                form.card,
                {
                  maxWidth: '85%',
                  alignSelf: item.mine ? 'flex-end' : 'flex-start',
                  backgroundColor: item.mine ? '#482471' : '#221B3A',
                },
              ]}
            >
              <Text style={{ color: 'white', fontSize: 16, lineHeight: 22 }}>
                {item.body}
              </Text>
              <Text style={{ color: '#C8BBD5', fontSize: 12 }}>
                {new Date(item.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                {item.mine && item.readAt ? ' · Read' : ''}
              </Text>
            </View>
          )}
          ListFooterComponent={
            next ? <Action title="Earlier messages" onPress={previous} /> : null
          }
        />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Field
            style={{ flex: 1, maxHeight: 110, borderRadius: 20 }}
            accessibilityLabel="Message"
            placeholder="Message"
            multiline
            editable={!sending}
            maxLength={4000}
            value={text}
            onChangeText={setText}
          />
          <ToolButton
            icon="send"
            label="Send message"
            emphasized
            disabled={sending || !text.trim()}
            onPress={send}
          />
        </View>
      </View>
    </Screen>
  );
}
