import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Image,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import MainHeader from '../components/MainHeader';
import { SafeAreaView } from 'react-native-safe-area-context';
import SelectionModal from '../components/SelectionModal';
import SearchFilterHeader from '../components/SearchFilterHeader';
import { colors, typography } from '../styles/tokens';
import apiService, { ConversationItem, MessageItem } from '../services/api';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SOCKET_URL = 'https://fyndr.mahakarshan.com';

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

function formatTime(ts?: number | string | null): string {
  if (!ts) return '';
  const n = typeof ts === 'string' ? Number(ts) || Date.parse(ts) : ts;
  const d = new Date(n < 1e12 ? n * 1000 : n);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  return isToday
    ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function ChatListsScreen({ navigation }: { navigation: any }) {
  const nav = useNavigation<any>();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'All' | 'Unread'>('All');
  const [filterVisible, setFilterVisible] = useState(false);

  const loadConversations = useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiService.getConversations();
      console.log('[ChatLists] Loaded conversations:', JSON.stringify(data, null, 2));
      setConversations(data);
    } catch (e) {
      console.error('[ChatLists] Failed to load conversations:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  // Refresh conversations every time the screen gains focus
  useFocusEffect(
    useCallback(() => {
      loadConversations();
    }, [loadConversations]),
  );

  // Socket.IO — listen for new messages to update the list in real time
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let aborted = false;

    (async () => {
      const token = await AsyncStorage.getItem('@auth_token');
      if (!token || aborted) return;

      const socket = io(SOCKET_URL, {
        transports: ['polling', 'websocket'],
        auth: { token },
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1500,
      });

      if (aborted) { socket.disconnect(); return; }
      socketRef.current = socket;

      socket.on('receive_message', (msg: MessageItem) => {
        setConversations(prev => {
          const idx = prev.findIndex(c => c.id === msg.conversationId);
          if (idx === -1) {
            loadConversations();
            return prev;
          }
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            lastMessage: msg.messageText ?? updated[idx].lastMessage,
            lastMessageAt: msg.createdAt,
            unreadCount: updated[idx].unreadCount + 1,
          };
          const [item] = updated.splice(idx, 1);
          updated.unshift(item);
          return updated;
        });
      });
    })();

    return () => {
      aborted = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [loadConversations]);

  const filteredData = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter(conv => {
      const name = (conv.otherUser?.fullName ?? '').toLowerCase();
      const matchesQuery = q.length === 0 || name.includes(q);
      const matchesFilter = filter === 'All' || (filter === 'Unread' && conv.unreadCount > 0);
      return matchesQuery && matchesFilter;
    });
  }, [conversations, query, filter]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <MainHeader onBellPress={() => nav.navigate('NotificationsScreen')} />

      <SearchFilterHeader
        query={query}
        onChangeQuery={setQuery}
        placeholder="Search chats"
        onPressFilter={() => setFilterVisible(true)}
        badgeCount={filter === 'Unread' ? 1 : 0}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#B44BFF" size="large" />
        </View>
      ) : filteredData.length === 0 ? (
        <View style={styles.center}>
          <Icon name="chat-outline" size={52} color="#3A2D5E" />
          <Text style={styles.emptyText}>
            {conversations.length === 0
              ? 'No conversations yet.\nMatch with someone to start chatting!'
              : 'No results'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredData}
          keyExtractor={item => String(item.id)}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: 8 }}
          onRefresh={loadConversations}
          refreshing={loading}
          renderItem={({ item }) => {
            const user = item.otherUser;
            const accent = ROLE_ACCENT[user?.role ?? ''] ?? '#B44BFF';
            const hasPhoto = !!user?.profilePhotoUrl;
            const initials = getInitials(user?.fullName);
            const hasUnread = item.unreadCount > 0;

            return (
              <TouchableOpacity
                onPress={() => {
                  console.log('[ChatLists] Opening conv', item.id, 'match', item.matchId, 'user', user?.fullName);
                  nav.navigate('MessagesScreen', {
                    matchId: item.matchId,
                    conversationId: item.id,
                    otherUser: user,
                  });
                }}
                style={styles.row}
                activeOpacity={0.8}
              >
                {hasPhoto ? (
                  <Image
                    source={{ uri: user!.profilePhotoUrl! }}
                    style={[styles.avatar, { borderColor: accent }]}
                  />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback, { borderColor: accent, backgroundColor: accent + '22' }]}>
                    <Text style={[styles.avatarInitials, { color: accent }]}>{initials}</Text>
                  </View>
                )}

                <View style={{ flex: 1, marginLeft: 14, justifyContent: 'center' }}>
                  <Text numberOfLines={1} style={[styles.name, hasUnread && styles.nameUnread]}>
                    {user?.fullName ?? 'Unknown'}
                  </Text>
                  <Text numberOfLines={1} style={[styles.lastMsg, hasUnread && styles.lastMsgUnread]}>
                    {item.lastMessage ?? 'No messages yet'}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end', justifyContent: 'center', minWidth: 52 }}>
                  <Text style={styles.time}>{formatTime(item.lastMessageAt)}</Text>
                  {hasUnread && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.unreadCount > 9 ? '9+' : item.unreadCount}</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      <SelectionModal
        visible={filterVisible}
        title="Filter Chats"
        options={['All', 'Unread']}
        selected={filter}
        onSelect={val => { setFilter(val as 'All' | 'Unread'); setFilterVisible(false); }}
        onClose={() => setFilterVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyText: { color: '#4A3D6E', marginTop: 12, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  avatar: { width: 54, height: 54, borderRadius: 27, borderWidth: 2 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarInitials: { fontSize: 18, fontFamily: typography.fonts.bold },
  name: { color: colors.textPrimary, fontFamily: typography.fonts.regular, fontSize: 16, marginBottom: 3 },
  nameUnread: { fontFamily: typography.fonts.bold },
  lastMsg: { color: colors.textSecondary, fontSize: 14, fontFamily: typography.fonts.regular },
  lastMsgUnread: { color: colors.textPrimary, fontFamily: typography.fonts.medium },
  time: { color: colors.textSecondary, fontSize: 12, fontFamily: typography.fonts.medium, marginBottom: 4 },
  badge: {
    backgroundColor: '#B44BFF',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: { color: '#fff', fontSize: 11, fontFamily: typography.fonts.bold },
});
