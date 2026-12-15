import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Dimensions,
  ImageBackground,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Screen from '../components/Screen';
import MainHeader from '../components/MainHeader';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import SearchFilterHeader from '../components/SearchFilterHeader';
import DiscoverFilterModal from '../components/DiscoverFilterModal';
import { ROLE_OPTIONS, INDUSTRY_OPTIONS } from '../utils/discoverFilters';
import { gradients, colors, typography } from '../styles/tokens';
import apiService, { MatchItem } from '../services/api';

const ROLE_ACCENT: Record<string, string> = {
  builder:  '#B44BFF',
  joiner:   '#00D4FF',
  investor: '#FFB020',
};
const ROLE_BG: Record<string, string> = {
  builder:  'rgba(180,75,255,0.22)',
  joiner:   'rgba(0,212,255,0.18)',
  investor: 'rgba(255,176,32,0.18)',
};

function getInitials(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

function formatMatchDate(ts?: number | string): string {
  if (!ts) return '';
  const n = typeof ts === 'string' ? Number(ts) || Date.parse(ts) : ts;
  const d = new Date(n < 1e12 ? n * 1000 : n);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48) / 2;

export default function MatchesScreen({ navigation }: any) {
  const nav = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filterVisible, setFilterVisible] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [newOnly, setNewOnly] = useState(false);

  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [likesCount, setLikesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [matchData, likes] = await Promise.all([
        apiService.getMyMatches(),
        apiService.getMyLikesCount().catch(() => 0),
      ]);
      setMatches(matchData);
      setLikesCount(likes);
    } catch (e) {
      console.warn('Matches load error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh matches every time the screen gains focus
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter(m => {
      const u = m.user;
      const role = (u.role ?? '').toUpperCase();
      const matchesQuery =
        q.length === 0 ||
        `${u.fullName ?? ''} ${u.role ?? ''}`.toLowerCase().includes(q);
      const roleOk = selectedRoles.length === 0 || selectedRoles.includes(role);
      const newOk = !newOnly;
      return matchesQuery && roleOk && newOk;
    });
  }, [query, matches, selectedRoles, newOnly]);

  return (
    <Screen>
      <MainHeader onBellPress={() => nav.navigate('NotificationsScreen')} style={{ paddingTop: 15, marginBottom: 10 }} />

      <SearchFilterHeader
        query={query}
        onChangeQuery={setQuery}
        placeholder="Search matches"
        onPressFilter={() => setFilterVisible(true)}
        badgeCount={(selectedRoles.length || 0) + (selectedIndustries.length || 0) + (newOnly ? 1 : 0)}
      />

      {/* Stats row */}
      <View style={styles.statsRow}>
        <StatRing
          icon="heart"
          iconColor="#FF6B9D"
          gradient={['rgba(255,107,157,0.5)', 'rgba(255,107,157,0.0)']}
          label="Likes"
          count={likesCount}
        />
        <TouchableOpacity onPress={() => navigation.navigate('ChatListsScreen')} activeOpacity={0.85}>
          <StatRing
            icon="message-outline"
            iconColor="#B44BFF"
            gradient={['rgba(180,75,255,0.5)', 'rgba(180,75,255,0.0)']}
            label="Connect"
            count={matches.length}
          />
        </TouchableOpacity>
      </View>

      {/* Header */}
      <View style={styles.matchesHeaderRow}>
        <Text style={styles.matchesHeader}>Your Matches</Text>
        <Text style={styles.matchesCount}>{matches.length}</Text>
      </View>

      {/* Grid */}
      {loading ? (
        <ActivityIndicator color="#B44BFF" size="large" style={{ marginTop: 40 }} />
      ) : filteredMatches.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>
            {matches.length === 0 ? 'No matches yet — go swipe! 👀' : 'No matches found'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredMatches}
          keyExtractor={item => String(item.matchId)}
          numColumns={2}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: Math.max(12, insets.bottom / 2) }}
          columnWrapperStyle={{ justifyContent: 'space-between' }}
          onRefresh={() => { setRefreshing(true); loadData(); }}
          refreshing={refreshing}
          renderItem={({ item }) => {
            const u = item.user;
            const role = (u.role ?? 'builder') as string;
            const accent = ROLE_ACCENT[role] ?? '#B44BFF';
            const roleBg = ROLE_BG[role] ?? 'rgba(180,75,255,0.22)';
            const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);
            const hasPhoto = !!u.profilePhotoUrl;
            const initials = getInitials(u.fullName);
            const matchDate = formatMatchDate(item.matchedAt);

            return (
              <TouchableOpacity
                style={[styles.card, { borderColor: accent }]}
                activeOpacity={0.9}
                onPress={() => nav.navigate('MessagesScreen', { matchId: item.matchId, otherUser: u })}
              >
                {hasPhoto ? (
                  <ImageBackground
                    source={{ uri: u.profilePhotoUrl! }}
                    style={styles.cardImageBg}
                    imageStyle={styles.cardImageBgStyle}
                  >
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.05)', 'rgba(24,18,50,0.95)']}
                      start={{ x: 0, y: 0.35 }}
                      end={{ x: 0, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <MatchCardOverlay
                      accent={accent} roleBg={roleBg} roleLabel={roleLabel}
                      fullName={u.fullName} matchDate={matchDate}
                    />
                  </ImageBackground>
                ) : (
                  <View style={[styles.cardImageBg, { backgroundColor: roleBg, alignItems: 'center', justifyContent: 'center' }]}>
                    <View style={[styles.cardInitialsCircle, { borderColor: accent }]}>
                      <Text style={[styles.cardInitialsText, { color: accent }]}>{initials}</Text>
                    </View>
                    <LinearGradient
                      colors={['transparent', 'rgba(24,18,50,0.95)']}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 0, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <MatchCardOverlay
                      accent={accent} roleBg={roleBg} roleLabel={roleLabel}
                      fullName={u.fullName} matchDate={matchDate}
                    />
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}

      <DiscoverFilterModal
        visible={filterVisible}
        onClose={() => setFilterVisible(false)}
        roles={ROLE_OPTIONS}
        industries={INDUSTRY_OPTIONS}
        selectedRoles={selectedRoles}
        selectedIndustries={selectedIndustries}
        newOnly={newOnly}
        onApply={(payload) => {
          setSelectedRoles(payload.roles);
          setSelectedIndustries(payload.industries);
          setNewOnly(payload.newOnly);
          setFilterVisible(false);
        }}
        onReset={() => {
          setSelectedRoles([]);
          setSelectedIndustries([]);
          setNewOnly(false);
        }}
      />
    </Screen>
  );
}

function MatchCardOverlay({ accent, roleBg, roleLabel, fullName, matchDate }: any) {
  return (
    <>
      {/* Matched badge */}
      <View style={[styles.matchedBadge, { backgroundColor: accent + 'CC' }]}>
        <Icon name="check-circle" size={12} color="#fff" />
        <Text style={styles.matchedBadgeText}> Matched</Text>
      </View>
      {/* Role pill */}
      <View style={[styles.cardRolePill, { backgroundColor: roleBg, borderColor: accent }]}>
        <Text style={[styles.cardRolePillText, { color: accent }]}>{roleLabel}</Text>
      </View>
      {/* Bottom */}
      <View style={styles.cardBottom}>
        <Text style={styles.cardName} numberOfLines={1}>{fullName ?? 'User'}</Text>
        <View style={styles.cardNameRow}>
          <View style={styles.dotOnline} />
          {!!matchDate && <Text style={styles.cardDateText}>{matchDate}</Text>}
        </View>
      </View>
    </>
  );
}

function StatRing({ icon, iconColor, gradient, label, count }: any) {
  return (
    <View style={styles.statItem}>
      <View style={styles.ringOuter}>
        <View style={styles.ringGap}>
          <View style={styles.ringInner}>
            <LinearGradient colors={gradient} style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
            <View style={styles.ringIconWrap}>
              <Icon name={icon} color={iconColor} size={28} />
            </View>
          </View>
        </View>
      </View>
      <Text style={styles.likeConnectLabel}>{label} <Text style={styles.boldCount}>{count}</Text></Text>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 60 },
  emptyText: { color: 'rgba(255,255,255,0.45)', fontSize: 16, fontFamily: 'Inter-Medium', textAlign: 'center', paddingHorizontal: 32 },
  statsRow: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-start',
    paddingHorizontal: 20, marginTop: 12, marginBottom: 8, gap: 32,
  },
  statItem: { alignItems: 'center' },
  ringOuter: {
    width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: '#FFFFFF33',
    alignItems: 'center', justifyContent: 'center', elevation: 5,
  },
  ringGap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center',
  },
  ringInner: {
    width: 72, height: 72, borderRadius: 36, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  ringIconWrap: { alignItems: 'center', justifyContent: 'center' },
  likeConnectLabel: { color: '#fff', fontFamily: 'Inter-Medium', fontSize: 16, marginTop: 7 },
  boldCount: { color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 },
  matchesHeaderRow: {
    flexDirection: 'row', alignItems: 'center',
    marginHorizontal: 20, marginBottom: 4, marginTop: 8,
  },
  matchesHeader: { color: '#fff', fontSize: 22, fontFamily: 'ZenDots-Regular', flex: 1 },
  matchesCount: { color: '#B44BFF', fontSize: 24, fontFamily: 'ZenDots-Regular', marginRight: 8 },

  // ── Card ──
  card: {
    width: CARD_WIDTH, borderRadius: 22, marginBottom: 14,
    backgroundColor: colors.card, overflow: 'hidden',
    shadowColor: '#000', elevation: 5, borderWidth: 1.5,
  },
  cardImageBg: { width: CARD_WIDTH, height: CARD_WIDTH * 1.3, position: 'relative' },
  cardImageBgStyle: { borderRadius: 20 },
  cardInitialsCircle: {
    width: 64, height: 64, borderRadius: 32, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)', zIndex: 2,
  },
  cardInitialsText: { fontSize: 22, fontFamily: 'Inter-Bold' },
  matchedBadge: {
    position: 'absolute', top: 10, left: 8,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, zIndex: 5,
  },
  matchedBadgeText: { color: '#fff', fontSize: 10, fontFamily: 'Inter-Bold' },
  cardRolePill: {
    position: 'absolute', top: 10, right: 8,
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, borderWidth: 1, zIndex: 5,
  },
  cardRolePillText: { fontSize: 10, fontFamily: 'Inter-Bold' },
  cardBottom: {
    position: 'absolute', left: 8, right: 8, bottom: 10, zIndex: 5,
  },
  cardNameRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3, gap: 5 },
  dotOnline: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#33DD59',
  },
  cardDateText: { color: 'rgba(255,255,255,0.55)', fontSize: 10, fontFamily: 'Inter-Regular' },
  cardName: {
    color: '#fff', fontFamily: 'ZenDots-Regular', fontSize: 16,
    textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4,
  },
});

/* ── Old mock data commented out ──────────────────────────────────────────────
const MOCK_MATCHES = [
  { id: '1', name: 'James B', percent: 100, title: 'CEO · Saas', image: 'https://randomuser.me/api/portraits/men/24.jpg', online: true },
  { id: '2', name: 'Eddie W', percent: 94, title: 'CEO · Saas', image: 'https://randomuser.me/api/portraits/men/30.jpg', online: true },
  { id: '3', name: 'Brandon D', percent: 89, title: 'CTO · Saas', image: 'https://randomuser.me/api/portraits/men/18.jpg', online: true },
  { id: '4', name: 'Alfredo R', percent: 80, title: 'CEO · Saas', image: 'https://randomuser.me/api/portraits/men/32.jpg', online: true },
];
─────────────────────────────────────────────────────────────────────────────── */

