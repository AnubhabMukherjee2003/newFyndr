import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Keyboard,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { io, Socket } from 'socket.io-client';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService, { FeedUser, MessageItem } from '../services/api';
import { RootStackParamList } from '../navigation/types';

type MessagesRouteProp = RouteProp<RootStackParamList, 'MessagesScreen'>;

const SOCKET_URL = 'https://fyndr.mahakarshan.com';
// const SOCKET_URL = 'http://10.111.191.102:3302'; // local dev

const ROLE_ACCENT: Record<string, string> = {
  builder: '#B44BFF',
  joiner: '#00D4FF',
  investor: '#FFB020',
};

function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

function toDate(ts: number | string): Date {
  const n = typeof ts === 'string' ? Number(ts) || Date.parse(ts) : ts;
  return new Date(n < 1e12 ? n * 1000 : n);
}

function formatTime(ts: number | string): string {
  return toDate(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(ts: number | string): string {
  const d = toDate(ts);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (isToday) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear();
  if (isYesterday) return 'Yesterday';

  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
}

function isSameDay(a: number | string, b: number | string): boolean {
  const da = toDate(a);
  const db = toDate(b);
  return da.getDate() === db.getDate() && da.getMonth() === db.getMonth() && da.getFullYear() === db.getFullYear();
}

export default function MessagesScreen() {
  const navigation = useNavigation<any>();
  const route      = useRoute<MessagesRouteProp>();
  const insets     = useSafeAreaInsets();

  const params = (route.params ?? {}) as {
    matchId?: number;
    conversationId?: number;
    otherUser?: FeedUser;
  };
  const { matchId, conversationId: initialConvId, otherUser } = params;

  const [messages,    setMessages]    = useState<MessageItem[]>([]);
  const [inputText,   setInputText]   = useState('');
  const [loading,     setLoading]     = useState(!!(initialConvId || matchId));
  const [sending,     setSending]     = useState(false);
  const [socketReady, setSocketReady] = useState(false);
  const [myUserId,    setMyUserId]    = useState<number | null>(null);

  const socketRef    = useRef<Socket | null>(null);
  const flatRef      = useRef<FlatList>(null);
  const convIdRef    = useRef<number | undefined>(initialConvId);
  // Unique temp key for the in-flight optimistic message
  const tempKeyRef   = useRef<number>(0);
  // Mirror of myUserId in a ref so socket closures can read it
  const myUserIdRef  = useRef<number | null>(null);

  const accent = ROLE_ACCENT[otherUser?.role ?? ''] ?? '#B44BFF';

  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => flatRef.current?.scrollToEnd({ animated }), 80);
  }, []);

  // ── Load current user ─────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem('@user_data');
      if (raw) {
        const u = JSON.parse(raw);
        console.log('[Messages] My userId:', u.id);
        setMyUserId(u.id);
        myUserIdRef.current = u.id;
      }
    })();
  }, []);

  // ── Load REST history — look up convId if not passed (e.g. from MatchesScreen) ──
  useEffect(() => {
    (async () => {
      try {
        let convId = initialConvId;

        if (!convId && matchId) {
          // No conversationId passed — check if one already exists for this match
          console.log('[Messages] No convId passed — searching by matchId:', matchId);
          setLoading(true);
          const convs = await apiService.getConversations();
          const found = convs.find(c => c.matchId === matchId);
          if (found) {
            console.log('[Messages] Found existing convId:', found.id, 'for matchId:', matchId);
            convId = found.id;
            convIdRef.current = found.id;
          } else {
            console.log('[Messages] No existing conversation for matchId:', matchId);
            setLoading(false);
            return;
          }
        }

        if (!convId) {
          console.log('[Messages] New conversation — no history to load.');
          return;
        }

        console.log('[Messages] Loading history for conversationId:', convId);
        const history = await apiService.getMessages(convId);
        console.log('[Messages] History count:', history.length);
        setMessages(history.slice().reverse()); // API returns newest-first
        scrollToBottom(false);
      } catch (e) {
        console.error('[Messages] Failed to load history:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, [initialConvId, matchId]);

  // ── Mark existing messages read (use convIdRef which may be set by history lookup) ──
  useEffect(() => {
    if (convIdRef.current) {
      apiService.markRead(convIdRef.current).catch(e =>
        console.warn('[Messages] markRead REST failed:', e),
      );
    }
  }, [initialConvId]);

  // ── Socket.io ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let aborted = false;

    (async () => {
      const token = await AsyncStorage.getItem('@auth_token');
      if (!token || aborted) {
        if (!token) console.error('[Messages] No auth token — socket cannot connect');
        return;
      }

      const socket = io(SOCKET_URL, {
        transports: ['polling', 'websocket'],
        auth: { token },
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1500,
      });

      // If component unmounted while we awaited the token, tear down immediately
      if (aborted) {
        socket.disconnect();
        return;
      }
      socketRef.current = socket;

      socket.on('connect', () => {
        console.log('[Messages] Socket CONNECTED — id:', socket.id);
        setSocketReady(true);
      });

      socket.on('connect_error', (err) => {
        console.error('[Messages] Socket CONNECT_ERROR:', err.message);
      });

      socket.on('disconnect', (reason) => {
        console.warn('[Messages] Socket DISCONNECTED reason:', reason);
        if (!aborted) setSocketReady(false);
      });

      socket.on('receive_message', (msg: MessageItem) => {
        const cid = convIdRef.current;
        if (cid && msg.conversationId !== cid) return;

        const isOwnMessage = msg.senderId === myUserIdRef.current;

        setMessages(prev => {
          if (prev.find(m => m.id === msg.id && m.id !== -1)) return prev;
          const hasPlaceholder = prev.find(m => m.id === -1 && (m as any)._tempKey === tempKeyRef.current);
          if (hasPlaceholder) {
            return prev.map(m =>
              m.id === -1 && (m as any)._tempKey === tempKeyRef.current
                ? { ...msg, isRead: false }
                : m,
            );
          }
          return [...prev, msg];
        });

        if (!cid) convIdRef.current = msg.conversationId;
        scrollToBottom();
        if (!isOwnMessage) {
          socket.emit('mark_read', { conversationId: msg.conversationId });
        }
      });

      socket.on('message_sent', ({ messageId, conversationId: cid }: { messageId: number; conversationId: number }) => {
        convIdRef.current = cid;
        setMessages(prev =>
          prev.map(m =>
            m.id === -1 && (m as any)._tempKey === tempKeyRef.current
              ? { ...m, id: messageId, conversationId: cid }
              : m,
          ),
        );
        setSending(false);
      });

      socket.on('message_read', ({ conversationId: cid }: { conversationId: number }) => {
        setMessages(prev =>
          prev.map(m => (m.conversationId === cid ? { ...m, isRead: true } : m)),
        );
      });

      socket.on('error', (err: { message: string }) => {
        console.error('[Messages] Socket error:', err.message);
        setSending(false);
      });
    })();

    return () => {
      aborted = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, []);

  // ── Send ──────────────────────────────────────────────────────────────────
  const sendMessage = useCallback(() => {
    const text = inputText.trim();
    if (!text) return;
    if (!myUserId) {
      console.warn('[Messages] sendMessage: myUserId not loaded yet');
      return;
    }
    if (!otherUser?.id) {
      console.warn('[Messages] sendMessage: otherUser.id missing');
      return;
    }
    if (!matchId) {
      console.warn('[Messages] sendMessage: matchId missing — cannot create conversation');
      return;
    }
    if (!socketRef.current?.connected) {
      console.error('[Messages] sendMessage: socket not connected');
      return;
    }

    console.log('[Messages] Sending — matchId:', matchId, 'to userId:', otherUser.id, 'text:', text);
    setSending(true);
    setInputText('');

    // Optimistic bubble — stamp with unique temp key
    const tempKey = Date.now();
    tempKeyRef.current = tempKey;
    const optimistic: MessageItem & { _tempKey: number } = {
      id: -1,
      conversationId: convIdRef.current ?? 0,
      senderId: myUserId,
      receiverId: otherUser.id,
      messageType: 'text',
      messageText: text,
      isRead: false,
      createdAt: tempKey,
      _tempKey: tempKey,
    };
    setMessages(prev => [...prev, optimistic]);
    scrollToBottom();

    socketRef.current.emit('send_message', {
      matchId,
      receiverId: otherUser.id,
      messageText: text,
    });
    console.log('[Messages] Emitted send_message');
  }, [inputText, myUserId, otherUser, matchId, scrollToBottom]);

  // ── Render bubble ─────────────────────────────────────────────────────────
  const renderMessage = useCallback(
    ({ item, index }: { item: MessageItem; index: number }) => {
      const isMine    = item.senderId === myUserId;
      const isPending = item.id === -1;
      const showDateSep = index === 0 || !isSameDay(item.createdAt, messages[index - 1].createdAt);
      return (
        <>
          {showDateSep && (
            <View style={styles.dateSepRow}>
              <View style={styles.dateSepLine} />
              <Text style={styles.dateSepText}>{formatDateLabel(item.createdAt)}</Text>
              <View style={styles.dateSepLine} />
            </View>
          )}
          <View style={[styles.msgRow, isMine ? styles.msgRowRight : styles.msgRowLeft]}>
            <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
              <Text style={[styles.bubbleText, isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs]}>
                {item.messageText}
              </Text>
              <View style={styles.bubbleMeta}>
                <Text style={styles.msgTime}>{formatTime(item.createdAt)}</Text>
                {isMine && (
                  isPending
                    ? <Icon name="clock-outline" size={12} color="#666" style={{ marginLeft: 3 }} />
                    : <Icon
                        name={item.isRead ? 'check-all' : 'check'}
                        size={12}
                        color={item.isRead ? accent : '#666'}
                        style={{ marginLeft: 3 }}
                      />
                )}
              </View>
            </View>
          </View>
        </>
      );
    },
    [myUserId, accent, messages],
  );

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="chevron-left" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerUser}>
          {otherUser?.profilePhotoUrl ? (
            <Image
              source={{ uri: otherUser.profilePhotoUrl }}
              style={[styles.headerAvatar, { borderColor: accent }]}
            />
          ) : (
            <View style={[styles.headerAvatar, styles.headerAvatarFallback, { borderColor: accent, backgroundColor: accent + '22' }]}>
              <Text style={[styles.headerAvatarText, { color: accent }]}>
                {getInitials(otherUser?.fullName)}
              </Text>
            </View>
          )}
          <View>
            <Text style={styles.headerName}>{otherUser?.fullName ?? 'Chat'}</Text>
            <View style={styles.headerStatusRow}>
              <View style={[styles.statusDot, { backgroundColor: socketReady ? '#33DD59' : '#666' }]} />
              <Text style={[styles.headerStatus, { color: socketReady ? '#33DD59' : '#888' }]}>
                {socketReady ? 'Connected' : 'Connecting…'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Messages + input */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color="#B44BFF" size="large" />
          </View>
        ) : (
          <FlatList
            ref={flatRef}
            data={messages}
            keyExtractor={item => `${item.id}-${item.createdAt}`}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageList}
            onContentSizeChange={() => scrollToBottom(false)}
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            keyboardShouldPersistTaps="handled"
            onScrollBeginDrag={Keyboard.dismiss}
            ListEmptyComponent={
              <View style={styles.center}>
                <Icon name="chat-outline" size={52} color="#2A1F4E" />
                <Text style={styles.emptyText}>
                  {matchId
                    ? `Start the conversation with ${otherUser?.fullName?.split(' ')[0] ?? 'them'}!`
                    : 'Say hello! 👋'}
                </Text>
              </View>
            }
          />
        )}

        {/* Input bar */}
        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type a message…"
            placeholderTextColor="#555"
            multiline
            maxLength={2000}
            onFocus={() => scrollToBottom()}
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              { backgroundColor: accent },
              (!inputText.trim() || sending || !socketReady) && styles.sendBtnDisabled,
            ]}
            onPress={sendMessage}
            disabled={!inputText.trim() || sending || !socketReady}
            activeOpacity={0.8}
          >
            {sending
              ? <ActivityIndicator color="#fff" size={16} />
              : <Icon name="send" size={20} color="#fff" />
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root:  { flex: 1, backgroundColor: '#0E0820' },
  flex:  { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#150E30',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  backBtn: { padding: 4, marginRight: 6 },
  headerUser: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  headerAvatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 2 },
  headerAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
  headerAvatarText: { fontSize: 15, fontWeight: '700' },
  headerName: { color: '#fff', fontSize: 16, fontWeight: '700' },
  headerStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  headerStatus: { fontSize: 11, fontWeight: '600' },

  messageList: { padding: 14, paddingBottom: 8, flexGrow: 1 },
  msgRow: { marginBottom: 8, maxWidth: '78%' },
  msgRowRight: { alignSelf: 'flex-end' },
  msgRowLeft: { alignSelf: 'flex-start' },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 6,
  },
  bubbleMine: { backgroundColor: '#3A1D6E', borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#1E1640', borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  bubbleTextMine: { color: '#F0E6FF' },
  bubbleTextTheirs: { color: '#C8C0E0' },
  bubbleMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 3, gap: 2 },
  msgTime: { color: '#7A6E9A', fontSize: 10 },
  emptyText: { color: '#4A3D6E', marginTop: 12, fontSize: 15, textAlign: 'center', paddingHorizontal: 32 },
  dateSepRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 12, paddingHorizontal: 8 },
  dateSepLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.08)' },
  dateSepText: { color: '#7A6E9A', fontSize: 11, fontWeight: '600', marginHorizontal: 10 },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: '#150E30',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: '#0E0820',
    borderRadius: 21,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(180,75,255,0.3)',
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.35 },
});
