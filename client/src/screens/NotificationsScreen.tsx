import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import SearchFilterHeader from '../components/SearchFilterHeader';
import SelectionModal from '../components/SelectionModal';
import Screen from '../components/Screen';

const notifications = [
  {
    id: '1',
    type: 'match',
    name: 'Priya',
    role: 'CTO • Fintech',
    avatar: 'https://randomuser.me/api/portraits/women/85.jpg',
    commitment: 'Full-time',
    stage: 'MVP / Early users',
    verified: true,
    when: '1m ago.',
    actions: [
      { label: 'Open Chat', type: 'primary' },
      { label: 'View Profile', type: 'secondary' },
    ],
  },
  {
    id: '2',
    type: 'view',
    name: 'Rahul',
    role: 'Product · SaaS',
    avatar: 'https://randomuser.me/api/portraits/men/32.jpg',
    commitment: 'Transitioning',
    stage: 'Idea / MVP',
    verified: true,
    when: '1m ago.',
    actions: [
      { label: 'Ignore', type: 'gray' },
      { label: 'View Profile', type: 'secondary' },
    ],
  },
  {
    id: '3',
    type: 'match',
    name: 'John',
    role: 'CEO • Edtech',
    avatar: 'https://randomuser.me/api/portraits/men/85.jpg',
    commitment: 'Full-time',
    stage: 'MVP / Early users',
    verified: true,
    when: '1m ago.',
    actions: [
      { label: 'Open Chat', type: 'primary' },
      { label: 'View Profile', type: 'secondary' },
    ],
  },
];

export default function NotificationsScreen({ navigation }: { navigation: any }) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filterVisible, setFilterVisible] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'All' | 'Matches' | 'Views'>('All');

  const filteredNotifications = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notifications.filter(n => {
      const matchesQuery = q.length === 0 || `${n.name} ${n.role}`.toLowerCase().includes(q);
      const matchesType =
        typeFilter === 'All' ||
        (typeFilter === 'Matches' && n.type === 'match') ||
        (typeFilter === 'Views' && n.type === 'view');
      return matchesQuery && matchesType;
    });
  }, [query, typeFilter]);

  return (
    <Screen scroll edges={["top"]} contentContainerStyle={{ paddingBottom: Math.max(16, insets.bottom) }}>
      <View style={styles.container}>
        {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16, marginBottom: 6, paddingHorizontal: 18 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ paddingRight: 4 }}>
            <Icon name="chevron-left" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.header}>Notifications</Text>
        </View>

        {/* Search + Filter header */}
        <SearchFilterHeader
          query={query}
          onChangeQuery={setQuery}
          placeholder="CEO, CTO"
          onPressFilter={() => setFilterVisible(true)}
          badgeCount={typeFilter !== 'All' ? 1 : 0}
        />

          <View style={styles.subHeaderRow}>
          <Text style={styles.subHeader}>
            All Notifications <Text style={styles.countText}>(12)</Text>
          </Text>
          <TouchableOpacity>
            <Text style={styles.markRead}>Mark as read</Text>
          </TouchableOpacity>
        </View>

        {filteredNotifications.map((item, idx) => (
          <React.Fragment key={item.id}>
            <NotificationCard data={item} />
            {/* Divider except last */}
            {idx < filteredNotifications.length - 1 && (
              <View style={styles.divider} />
            )}
          </React.Fragment>
        ))}
        <SelectionModal
          visible={filterVisible}
          title="Filter by"
          options={["All", "Matches", "Views"]}
          selected={typeFilter}
          onSelect={(val) => { setTypeFilter(val as 'All' | 'Matches' | 'Views'); setFilterVisible(false); }}
          onClose={() => setFilterVisible(false)}
        />
      </View>
    </Screen>
  );
}

function NotificationCard({ data }: { data: typeof notifications[0] }) {
  const navigation = useNavigation<any>();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 24, paddingHorizontal: 18 }}>
      {/* Avatar with badge */}
      <View style={{ marginRight: 15 }}>
        <View style={styles.avatarWrap}>
          <Image source={{ uri: data.avatar }} style={styles.avatar} />
          {data.verified && (
            <View style={styles.verifiedBadge}>
              <Icon name="check-decagram" size={17} color="#BC3AFF" />
            </View>
          )}
        </View>
      </View>
      {/* Content */}
      <View style={{ flex: 1 }}>
        <Text style={styles.textRow}>
          <Text style={{ fontWeight: '600', color: '#fff' }}>
            {data.type === 'match' ? 'You matched with ' : ''}
            {data.name}
            {data.role ? ' · ' + data.role : ''}
          </Text>
          {data.type === 'view'
            ? <Text style={{ color: '#fff' }}> viewed your profile and showed interest.</Text>
            : null}
        </Text>
        <Text style={styles.metaText}>
          Commitment: <Text style={{ color: '#fff' }}>{data.commitment}</Text>{' '}
        </Text>
        <Text style={styles.metaText}>
          Stage preference: <Text style={{ color: '#fff' }}>{data.stage}</Text>
        </Text>
        <Text style={styles.metaText}>
          Verified Profile
        </Text>
        {/* Actions */}
        <View style={{ flexDirection: 'row', marginTop: 8 }}>
          {data.actions.map((action, i) => (
            <TouchableOpacity
              key={action.label}
              style={[
                styles.actionBtn,
                action.type === 'primary' && styles.actionPrimary,
                action.type === 'gray' && styles.actionGray,
                action.type === 'secondary' && styles.actionSecondary,
                { marginRight: i < data.actions.length - 1 ? 10 : 0 }
              ]}
              onPress={() => {
                if (action.label === 'Open Chat') {
                  navigation.navigate('MessagesScreen', {
                    userId: data.id,
                    name: data.name,
                    avatar: data.avatar,
                  });
                }
              }}
            >
              <Text
                style={[
                  styles.actionBtnText,
                  action.type === 'primary' && { color: '#fff' },
                  action.type === 'gray' && { color: '#252140' },
                  action.type === 'secondary' && { color: '#252140' },
                ]}
              >
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      {/* Time */}
      <View style={{ alignSelf: 'flex-start', marginLeft: 12 }}>
        <Text style={styles.timeAgo}>{data.when}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, },
  header: {
    flex: 1,
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 26,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  subHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 35,
    paddingHorizontal: 18,
    
  },
  subHeader: {
    color: '#fff',
    fontFamily: 'Inter-Medium',
    fontSize: 17,
  },
  countText: {
    color: '#BC3AFF',
    fontFamily: 'Inter-Bold',
  },
  markRead: {
    color: '#C2BBF9',
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    textDecorationLine: 'underline',
  },
  divider: {
    borderBottomColor: '#231B3A',
    borderBottomWidth: 1.4,
    marginVertical: 8,
    marginLeft: 60,
  },
  avatarWrap: {
    position: 'relative',
    width: 53,
    height: 53,
  },
  avatar: {
    width: 53,
    height: 53,
    borderRadius: 27,
    borderWidth: 2,
    borderColor: '#BC3AFF',
  },
  verifiedBadge: {
    position: 'absolute',
    right: -7,
    bottom: -4,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#fff',
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  textRow: {
    color: '#fff',
    fontSize: 16.5,
    marginBottom: 2,
    fontFamily: 'Inter-Bold',
  },
  metaText: {
    color: '#A99ED5',
    fontSize: 13.2,
    marginBottom: 1.5,
    fontFamily: 'Inter-Regular',
  },
  actionBtn: {
    borderRadius: 17,
    paddingVertical: 7,
    paddingHorizontal: 18,
    minWidth: 90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPrimary: {
    backgroundColor: '#C13EFF',
  },
  actionGray: {
    backgroundColor: '#E3E5ED',
  },
  actionSecondary: {
    backgroundColor: '#fff',
    borderWidth: 0,
  },
  actionBtnText: {
    fontFamily: 'Inter-Bold',
    fontSize: 14,
    color: '#252140',
    letterSpacing: 0.3,
  },
  timeAgo: {
    color: '#B0A9E0',
    fontSize: 12.5,
    fontFamily: 'Inter-Regular',
    marginTop: 4,
  },
});
