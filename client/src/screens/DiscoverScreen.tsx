import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Dimensions,
  ImageBackground,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Screen from '../components/Screen';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import MainHeader from '../components/MainHeader';
import Background from '../components/Background';
import SearchFilterHeader from '../components/SearchFilterHeader';
import { colors, typography } from '../styles/tokens';
import DiscoverFilterModal from '../components/DiscoverFilterModal';
import { ROLE_OPTIONS, INDUSTRY_OPTIONS } from '../utils/discoverFilters';
import apiService, { FeedUser } from '../services/api';
import { Profile } from '../components/SwipeDeck';

// ── Role-based colour accents ──────────────────────────────────────────────────
const ROLE_ACCENT: Record<string, string> = {
  builder: '#B44BFF',
  joiner:  '#00D4FF',
  investor:'#FFB020',
};
const ROLE_BG: Record<string, string> = {
  builder: 'rgba(180,75,255,0.18)',
  joiner:  'rgba(0,212,255,0.18)',
  investor:'rgba(255,176,32,0.18)',
};

function getInitials(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

const { width } = Dimensions.get('window');
const CARD_GAP = 16;
const CARD_W = (width - CARD_GAP * 3) / 2;

export default function DiscoverScreen() {
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');
  const [filterVisible, setFilterVisible] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [newOnly, setNewOnly] = useState(false);
  const [minExpYr, setMinExpYr] = useState<number | undefined>(undefined);
  const [swipeMode, setSwipeMode] = useState(false);

  const [feed, setFeed] = useState<FeedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadFeed = useCallback(async (filters?: { minExpYr?: number }) => {
    try {
      setLoading(true);
      const data = await apiService.getFeed(filters);
      setFeed(data);
    } catch (e) {
      console.warn('Feed load error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Refresh feed every time screen gains focus (removes already-swiped profiles)
  useFocusEffect(
    useCallback(() => {
      loadFeed({ minExpYr });
    }, [loadFeed, minExpYr]),
  );

  const filteredData = useMemo(() => {
    const q = query.trim().toLowerCase();
    return feed.filter(item => {
      const role = (item.role ?? '').toUpperCase();
      const matchesQuery =
        q.length === 0 ||
        `${item.fullName ?? ''} ${item.role ?? ''}`.toLowerCase().includes(q);
      const roleOk = selectedRoles.length === 0 || selectedRoles.includes(role);
      const newOk = !newOnly;
      return matchesQuery && roleOk && newOk;
    });
  }, [query, feed, selectedRoles, newOnly]);

  const activeFilterCount =
    (selectedRoles.length || 0) +
    (selectedIndustries.length || 0) +
    (newOnly ? 1 : 0) +
    (minExpYr !== undefined ? 1 : 0);

  async function handleLike(item: FeedUser) {
    try {
      const res = await apiService.swipeRight(item.id);
      setFeed(prev => prev.filter(u => u.id !== item.id));
      if (res.matched) {
        Alert.alert("🎉 It's a Match!", `You and ${item.fullName ?? 'someone'} liked each other!`);
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not record like');
    }
  }

  return (
    <Background>
      <Screen>
        <View style={styles.container}>
          <MainHeader onBellPress={() => navigation.navigate('NotificationsScreen')} />

          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeBtn, !swipeMode && styles.modeBtnActive]}
              onPress={() => setSwipeMode(false)}
            >
              <Text style={[styles.modeBtnText, !swipeMode && styles.modeBtnTextActive]}>Grid</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, swipeMode && styles.modeBtnActive]}
              onPress={() => {
                const profiles: Profile[] = filteredData.map(u => ({
                  id: String(u.id),
                  name: u.fullName ?? 'User',
                  role: u.role ?? 'member',
                  industry: '',
                  image: u.profilePhotoUrl ?? require('../assets/images/static-face.png'),
                  matchPercent: u.matchScore,
                  fullData: u,
                }));
                navigation.navigate('SwipeScreen', { profiles, initialIndex: 0 });
              }}
            >
              <Text style={[styles.modeBtnText, swipeMode && styles.modeBtnTextActive]}>Swipe 🔥</Text>
            </TouchableOpacity>
          </View>

          <SearchFilterHeader
            query={query}
            onChangeQuery={setQuery}
            placeholder="CEO, CTO, City…"
            onPressFilter={() => setFilterVisible(true)}
            badgeCount={activeFilterCount}
            style={{ marginHorizontal: 16, marginTop: 12, marginBottom: 12 }}
          />

          {loading ? (
            <ActivityIndicator color="#B44BFF" size="large" style={{ marginTop: 60 }} />
          ) : filteredData.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>No profiles found</Text>
            </View>
          ) : (
            <FlatList
              data={filteredData}
              keyExtractor={item => String(item.id)}
              numColumns={2}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: CARD_GAP, paddingBottom: 20 }}
              columnWrapperStyle={{ justifyContent: 'space-between' }}
              onRefresh={() => { setRefreshing(true); loadFeed({ minExpYr }); }}
              refreshing={refreshing}
              renderItem={({ item }) => (
                <DiscoverCard
                  item={item}
                  onLike={() => handleLike(item)}
                  onPress={() => navigation.navigate('UserDetailScreen', { profile: item })}
                />
              )}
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
            minExpYr={minExpYr}
            onApply={payload => {
              setSelectedRoles(payload.roles);
              setSelectedIndustries(payload.industries);
              setNewOnly(payload.newOnly);
              setMinExpYr(payload.minExpYr);
              setFilterVisible(false);
              loadFeed({ minExpYr: payload.minExpYr });
            }}
            onReset={() => {
              setSelectedRoles([]);
              setSelectedIndustries([]);
              setNewOnly(false);
              setMinExpYr(undefined);
              loadFeed({});
            }}
          />
        </View>
      </Screen>
    </Background>
  );
}

// ── DiscoverCard ───────────────────────────────────────────────────────────────
function DiscoverCard({
  item,
  onLike,
  onPress,
}: {
  item: FeedUser;
  onLike: () => void;
  onPress: () => void;
}) {
  const role = (item.role ?? 'builder') as string;
  const accent = ROLE_ACCENT[role] ?? '#B44BFF';
  const roleBg = ROLE_BG[role] ?? 'rgba(180,75,255,0.18)';
  const cityLabel = (item.roleProfile as any)?.city ?? '';
  const hasPhoto = !!item.profilePhotoUrl;
  const initials = getInitials(item.fullName);
  const score = item.matchScore;

  return (
    <TouchableOpacity
      style={[styles.card, { borderColor: accent }]}
      activeOpacity={0.88}
      onPress={onPress}
      onLongPress={onLike}
    >
      {hasPhoto ? (
        <ImageBackground
          source={{ uri: item.profilePhotoUrl! }}
          style={styles.cardImage}
          imageStyle={styles.cardImageStyle}
        >
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.1)', 'rgba(24,18,50,0.92)']}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 0, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <CardContent
            item={item}
            accent={accent}
            roleBg={roleBg}
            cityLabel={cityLabel}
            score={score}
            onLike={onLike}
          />
        </ImageBackground>
      ) : (
        <View
          style={[
            styles.cardImage,
            { backgroundColor: roleBg, alignItems: 'center', justifyContent: 'center' },
          ]}
        >
          <View style={[styles.initialsCircle, { borderColor: accent }]}>
            <Text style={[styles.initialsText, { color: accent }]}>{initials}</Text>
          </View>
          <LinearGradient
            colors={['transparent', 'rgba(24,18,50,0.92)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 0, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <CardContent
            item={item}
            accent={accent}
            roleBg={roleBg}
            cityLabel={cityLabel}
            score={score}
            onLike={onLike}
          />
        </View>
      )}
    </TouchableOpacity>
  );
}

function CardContent({
  item,
  accent,
  roleBg,
  cityLabel,
  score,
  onLike,
}: {
  item: FeedUser;
  accent: string;
  roleBg: string;
  cityLabel: string;
  score?: number;
  onLike: () => void;
}) {
  const roleLabel =
    (item.role ?? 'member').charAt(0).toUpperCase() + (item.role ?? 'member').slice(1);
  return (
    <>
      <View style={[styles.rolePill, { backgroundColor: roleBg, borderColor: accent }]}>
        <Text style={[styles.roleText, { color: accent }]}>{roleLabel}</Text>
      </View>

      {score !== undefined && (
        <View style={[styles.scorePill, { backgroundColor: accent + 'CC' }]}>
          <Text style={styles.scoreText}>{Math.round(score)}%</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.likeBtn, { borderColor: accent }]}
        onPress={onLike}
        activeOpacity={0.8}
      >
        <Text style={styles.likeBtnText}>👍</Text>
      </TouchableOpacity>

      <View style={styles.nameOverlay}>
        <Text style={styles.name} numberOfLines={1}>
          {item.fullName ?? 'User'}
        </Text>
        {!!cityLabel && (
          <Text
            style={[styles.cityLabel, { color: accent + 'CC' }]}
            numberOfLines={1}
          >
            {cityLabel}
          </Text>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  modeRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    padding: 3,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 10,
  },
  modeBtnActive: { backgroundColor: '#B44BFF' },
  modeBtnText: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontFamily: 'Inter-Medium' },
  modeBtnTextActive: { color: '#fff', fontFamily: 'Inter-Bold' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 80 },
  emptyText: { color: 'rgba(255,255,255,0.45)', fontSize: 16, fontFamily: 'Inter-Medium' },
  card: {
    width: CARD_W,
    borderRadius: 18,
    marginBottom: 16,
    backgroundColor: colors.card,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 7,
    borderWidth: 1.5,
  },
  cardImage: {
    width: '100%',
    height: CARD_W * 1.4,
    position: 'relative',
  },
  cardImageStyle: { width: '100%', height: '100%' },
  initialsCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginBottom: 4,
    zIndex: 2,
  },
  initialsText: {
    fontSize: 26,
    fontFamily: 'Inter-Bold',
  },
  rolePill: {
    position: 'absolute',
    top: 10,
    left: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    zIndex: 5,
  },
  roleText: { fontSize: 11, fontFamily: 'Inter-Bold' },
  scorePill: {
    position: 'absolute',
    top: 10,
    right: 44,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    zIndex: 5,
  },
  scoreText: { color: '#fff', fontSize: 11, fontFamily: 'Inter-Bold' },
  likeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    borderWidth: 1,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  likeBtnText: { fontSize: 14 },
  nameOverlay: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 10,
    zIndex: 5,
  },
  name: {
    color: '#fff',
    fontSize: typography.sizes.name,
    fontFamily: typography.fonts.bold,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  cityLabel: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    marginTop: 1,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.onlineGreen,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  searchInput: { flex: 1, color: colors.textPrimary, marginRight: 12, fontSize: 15 },
});
