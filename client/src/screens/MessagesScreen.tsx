// @refresh reset
import React, { useCallback, useRef, useState, useSyncExternalStore } from 'react';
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
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {chatMessageKey, mergeChatMessages, type ChatMessage as Msg} from '../services/chatOutbox';
import { watchChat } from '../services/chatSocket';
import {useNotifications} from '../components/NotificationCenter';
import {markConversationNoticesRead} from '../services/notices';
import {browseCache} from '../services/browseCache';
import { matching, type Match, type PublicProfile, message } from '../services/matching';

type Page = { items: Msg[]; next: string | null };
type Props = NativeStackScreenProps<RootStackParamList, 'MessagesScreen'>;
export default function MessagesScreen(props: Props) {
  return <ConversationScreen key={props.route.params.peer} {...props}/>;
}

function ConversationScreen({navigation, route}: Props) {
  const peer = route.params.peer;
  const {refresh:refreshNotifications} = useNotifications();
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
    [revision, setRevision] = useState(0);
  const pages = useRef(false), older = useRef(false);
  const list = useRef<FlatList<Msg>>(null);
  const draft = useRef({text: '', file: undefined as SelectedFile | undefined});
  const outgoing = useSyncExternalStore(api.chatOutbox.subscribe, () => api.chatOutbox.snapshot(peer));
  const messages = mergeChatMessages(outgoing.map(entry => entry.message), rows);

  const merge = useCallback((items: Msg[]) => {
    setRows(old => mergeChatMessages(old, items));
    api.chatOutbox.acknowledge(peer, items);
  }, [peer]);
  function changeText(value: string) {
    draft.current.text = value;
    setText(value);
  }
  function changeFile(value?: SelectedFile) {
    draft.current.file = value;
    setFile(value);
  }
  const noticeSync = useRef({running:false, needed:true});
  const syncNotices = useCallback(async ()=>{
    const state = noticeSync.current;
    if (state.running) return;
    state.running = true;
    try {
      while (state.needed) {
        state.needed = false;
        try {
          await markConversationNoticesRead(peer);
          refreshNotifications();
        } catch {
          state.needed = true;
          break;
        }
      }
    } finally {
      state.running = false;
    }
  }, [peer, refreshNotifications]);
  const mark = useCallback(async (items: Msg[]) => {
    const ids = items.filter(m => !m.mine && !m.readAt).map(m => m.id);
    if (ids.length) {
      await api.request(path + '/read', {
        method: 'POST', body: JSON.stringify({ids}),
      });
      noticeSync.current.needed = true;
    }
    if (noticeSync.current.needed) void syncNotices();
  }, [path, syncNotices]);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      noticeSync.current.needed = true;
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
              api.chatOutbox.forgetDelivered(peer);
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
    }, [path, revision, mark, merge, peer]),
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
      if (selected) { changeFile(selected); setError(''); }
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
  function send() {
    const body = draft.current.text.trim();
    const attachment = draft.current.file;
    if (!body && !attachment) return;
    changeText('');
    changeFile(undefined);
    setComposerPanel(undefined);
    setError('');
    api.chatOutbox.enqueue(peer, body, attachment);
    list.current?.scrollToOffset({offset: 0, animated: true});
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
          ref={list}
          data={messages}
          keyExtractor={chatMessageKey}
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
              {item.attachment && (item.status
                ? <View style={s.attachment}><Icon name="file-outline" color="#EADDEC" size={22}/><Text style={[form.body,{flexShrink:1}]}>{item.attachment.filename}</Text></View>
                : <Action title={(downloading === item.id ? 'Saving ' : 'Save ') + item.attachment.filename}
                    disabled={!!downloading} onPress={() => download(item)}/>)}
              {(!item.attachment || item.body !== 'Attachment: ' + item.attachment.filename) && <Text style={{ color: 'white', fontSize: 16, lineHeight: 22 }}>
                {item.body}
              </Text>}
              <View style={s.receipt}>
                <Text style={s.time}>{new Date(item.createdAt).toLocaleTimeString([], {
                  hour: '2-digit', minute: '2-digit',
                })}</Text>
                {item.mine && <Icon
                  name={item.status === 'pending' ? 'clock-outline' : item.status === 'failed' ? 'alert-circle-outline' : item.readAt ? 'check-all' : 'check'}
                  size={16} color={item.status === 'failed' ? '#FF9DA9' : item.readAt ? '#C9B0FF' : '#C8BBD5'}
                  accessibilityRole="image"
                  accessibilityLabel={item.status === 'pending' ? 'Sending' : item.status === 'failed' ? 'Send failed' : item.readAt ? 'Read' : 'Sent'}/>}
              </View>
              {item.status === 'failed' && <Pressable accessibilityRole="button" accessibilityLabel="Retry message"
                accessibilityHint={item.sendError} style={s.retry} onPress={() => api.chatOutbox.retry(peer, item.clientKey!)}>
                <Icon name="refresh" size={16} color="#FFBCC5"/><Text style={s.retryText}>Failed · Retry</Text>
              </Pressable>}
            </View>
          )}
          ListFooterComponent={
            next ? <Action title="Earlier messages" onPress={previous} /> : null
          }
        />
        {composerPanel === 'emoji' && <View style={s.emojiRow}>
          {['👋','🙂','❤️','👍','🎉','🚀'].map(emoji=><Pressable key={emoji} accessibilityRole="button" accessibilityLabel={'Insert '+emoji}
            disabled={text.length + emoji.length > 4000} style={s.emojiKey} onPress={()=>{changeText(draft.current.text+emoji);setComposerPanel(undefined);}}>
            <Text style={{fontSize:24}}>{emoji}</Text></Pressable>)}
        </View>}
        {file && <View style={form.row}><Text style={[form.body,{flex:1}]}>{file.name}</Text>
          <ToolButton icon="close" label="Remove attachment" onPress={() => changeFile(undefined)}/></View>}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
          <ToolButton icon="emoticon-outline" label="Emoji" active={composerPanel === 'emoji'}
            onPress={()=>setComposerPanel(composerPanel === 'emoji' ? undefined : 'emoji')}/>
          <Field
            style={{ flex: 1, maxHeight: 110, borderRadius: 20 }}
            accessibilityLabel="Message"
            placeholder="Write a message"
            multiline
            maxLength={4000}
            value={text}
            onChangeText={changeText}
          />
          <ToolButton icon="paperclip" label="Attach PDF, JPEG or PNG" active={!!file} onPress={chooseFile}/>
          <ToolButton
            icon="send"
            label="Send message"
            emphasized
            disabled={!text.trim() && !file}
            onPress={send}
          />
        </View>
      </View>
    </Screen>
  );
}

const s=StyleSheet.create({
  attachment:{flexDirection:'row',alignItems:'center',gap:8},
  receipt:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:5},
  time:{color:'#C8BBD5',fontSize:12},
  retry:{flexDirection:'row',alignItems:'center',gap:5,alignSelf:'flex-end',minHeight:36},
  retryText:{color:'#FFBCC5',fontSize:12,fontFamily:'Inter-Medium'},

  emojiRow:{flexDirection:'row',flexWrap:'wrap',backgroundColor:'#251C31',borderRadius:16,padding:4},
  emojiKey:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
});
