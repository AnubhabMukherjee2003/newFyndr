import React, { useCallback, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { ToolButton } from '../components/BrowseControls';
import VerifiedBadge from '../components/VerifiedBadge';
import {getInitials} from '../styles/discoverCard';
import Screen from '../components/Screen';
import { Action, Field, form } from '../components/MatchingForm';
import {pickChatFile, saveChatFile, type SelectedFile} from '../services/chatFiles';
import api, {HttpError} from '../services/api';
import { watchChat } from '../services/chatSocket';
import {browseCache} from '../services/browseCache';
import { matching, type Match, type PublicProfile, message } from '../services/matching';

type Msg = {
  id: string;
  body: string;
  mine: boolean;
  attachment?: {filename: string; mime: string; size: number} | null;
  createdAt: string;
  readAt: string | null;
};
type Page = { items: Msg[]; next: string | null };
export default function MessagesScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'MessagesScreen'>) {
  const peer = route.params.peer;
  const [person, setPerson] = useState<PublicProfile>();
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const [composerPanel,setComposerPanel] = useState<'emoji'>();
  const [file, setFile] = useState<SelectedFile>();
  const [downloading, setDownloading] = useState<string>();
  React.useEffect(() => {
    let live = true;
    const cached = browseCache.peek<Match[]>('matches')?.find(row=>row.receiver.id === peer)?.receiver;
    setPerson(cached);
    if (!cached || cached.isVerified===undefined) matching.publicProfile(peer).then(profile=>{if (live) setPerson(profile);}).catch(()=>{});
    return () => {live = false;};
  }, [peer]);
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
      let live = true;
      async function refresh() {
        try {
          const page = await api.request<Page>(path + '/messages');
          if (live) {
            merge(page.items);
            if (!pages.current) setNext(page.next);
            setError('');
            await mark(page.items);
          }
        } catch (e) {
          if (live) {
            if (e instanceof HttpError && e.status === 403) {
              setRows([]); setPerson(undefined); setNext(null);
              browseCache.invalidate('matches', 'person/' + peer);
            }
            setError(message(e));
          }
        }
      }
      const stop = watchChat(refresh, route.params.peer);
      return () => {
        live = false;
        stop();
      };
    }, [path, revision, mark, route.params.peer, peer]),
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
  async function chooseFile() {
    try {
      setComposerPanel(undefined);
      const selected = await pickChatFile();
      if (selected) { setFile(selected); key.current = undefined; setError(''); }
    } catch (e) { setError(message(e)); }
  }
  async function download(row: Msg) {
    if (downloading || !row.attachment) return;
    setDownloading(row.id);
    try {
      await saveChatFile(peer, row.id, row.attachment.filename, row.attachment.mime);
    } catch (e) { setError(message(e)); }
    finally { setDownloading(undefined); }
  }
  async function send() {
    const body = text.trim();
    if ((!body && !file) || sendLock.current) return;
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
      let payload: FormData | string;
      if (file) {
        payload = new FormData();
        payload.append('clientKey', key.current.value);
        payload.append('body', body);
        payload.append('file', file as never);
      } else payload = JSON.stringify({body, clientKey: key.current.value});
      const saved = await api.request<Msg>(path + '/messages', {
        method: 'POST',
        body: payload,
      });
      merge([saved]);
      setText('');
      setFile(undefined);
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
          <Text style={form.title}>Messages</Text>
        </View>
        <View style={{flexDirection:'row',alignItems:'center',gap:12,borderBottomWidth:1,borderBottomColor:'#372A42',paddingBottom:12}}>
          <View style={{width:46,height:46,borderRadius:23,alignItems:'center',justifyContent:'center',backgroundColor:'#503451',overflow:'hidden'}}>
            <Text style={form.label}>{getInitials(route.params.name)}</Text>
            {!!person?.profilePhotoUrl && person.profilePhotoUrl !== failedPhoto && <Image source={{uri:person.profilePhotoUrl}}
              style={StyleSheet.absoluteFill} onError={()=>setFailedPhoto(person.profilePhotoUrl!)}/>}
          </View>
          <View style={{flex:1}}><View style={[form.row,{gap:5}]}><Text style={[form.label,{flexShrink:1}]}>{route.params.name}</Text>{person?.isVerified && <VerifiedBadge/>}</View>
            {!!person?.roleSchema && <Text style={form.body}>{person.roleSchema.roleName}</Text>}
          </View>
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
                  backgroundColor: item.mine ? '#354055' : '#512052',
                  borderWidth: 0, borderRadius: 18,
                  borderBottomRightRadius: item.mine ? 4 : 18,
                  borderBottomLeftRadius: item.mine ? 18 : 4,
                },
              ]}
            >
              {item.attachment && <Action title={(downloading === item.id ? 'Saving ' : 'Save ') + item.attachment.filename}
                disabled={!!downloading} onPress={() => download(item)}/>}
              {(!item.attachment || item.body !== 'Attachment: ' + item.attachment.filename) && <Text style={{ color: 'white', fontSize: 16, lineHeight: 22 }}>
                {item.body}
              </Text>}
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
        {composerPanel === 'emoji' && <View style={s.emojiRow}>
          {['👋','🙂','❤️','👍','🎉','🚀'].map(emoji=><Pressable key={emoji} accessibilityRole="button" accessibilityLabel={'Insert '+emoji}
            disabled={sending || text.length + emoji.length > 4000} style={s.emojiKey} onPress={()=>{setText(text+emoji);setComposerPanel(undefined);}}>
            <Text style={{fontSize:24}}>{emoji}</Text></Pressable>)}
        </View>}
        {file && <View style={form.row}><Text style={[form.body,{flex:1}]}>{file.name}</Text>
          <ToolButton icon="close" label="Remove attachment" disabled={sending} onPress={() => {setFile(undefined); key.current = undefined;}}/></View>}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
          <ToolButton icon="emoticon-outline" label="Emoji" active={composerPanel === 'emoji'}
            onPress={()=>setComposerPanel(composerPanel === 'emoji' ? undefined : 'emoji')}/>
          <Field
            style={{ flex: 1, maxHeight: 110, borderRadius: 20 }}
            accessibilityLabel="Message"
            placeholder="Write a message"
            multiline
            editable={!sending}
            maxLength={4000}
            value={text}
            onChangeText={setText}
          />
          <ToolButton icon="paperclip" label="Attach PDF, JPEG or PNG" active={!!file} disabled={sending} onPress={chooseFile}/>
          <ToolButton
            icon="send"
            label="Send message"
            emphasized
            disabled={sending || (!text.trim() && !file)}
            onPress={send}
          />
        </View>
      </View>
    </Screen>
  );
}

const s=StyleSheet.create({
  emojiRow:{flexDirection:'row',flexWrap:'wrap',backgroundColor:'#251C31',borderRadius:16,padding:4},
  emojiKey:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
});
