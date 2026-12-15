import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  View,
  BackHandler,
  StyleSheet,
  Text,
  useWindowDimensions,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import MainHeader from '../components/MainHeader';
import SwipeDeck, { Profile } from '../components/SwipeDeck';
import MatchModal from '../components/MatchModal';
import PremiumModal from '../components/PremiumModal';
import { colors, typography } from '../styles/tokens';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Screen from '../components/Screen';
import apiService from '../services/api';


export default function SwipeScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { profiles, initialIndex } = route.params || {};

  const FREE_SWIPE_LIMIT = 5;
  const [showMatch, setShowMatch] = useState(false);
  const [showPremium, setShowPremium] = useState(false);
  const [swipeCount, setSwipeCount] = useState(0);
  const swipeCountRef = useRef(0);


  const data: Profile[] = useMemo(() => {
    if (Array.isArray(profiles) && profiles.length > 0) return profiles;
    return [
      { id: '1', name: 'Halima K', role: 'CTO', industry: 'Fintech', image: require('../assets/images/static-face.png'), matchPercent: 82, verified: true, likedYou: true },
      { id: '2', name: 'Vanessa R', role: 'CEO', industry: 'SaaS', image: require('../assets/images/static-face.png'), matchPercent: 75, verified: true },
    ];
  }, [profiles]);

  const effectiveThreshold = Math.min(FREE_SWIPE_LIMIT, data.length);
  const startIdx =
    typeof initialIndex === 'number' && initialIndex >= 0 && initialIndex < data.length
      ? initialIndex
      : 0;

  const deck = useMemo(
    () => [...data.slice(startIdx), ...data.slice(0, startIdx)],
    [data, startIdx]
  );

  useEffect(() => {
    swipeCountRef.current = swipeCount;
  }, [swipeCount]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showPremium) return true;
      if (showMatch) {
        setShowMatch(false);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [showPremium, showMatch]);

  useEffect(() => {
    if (!showPremium && swipeCount >= effectiveThreshold) {
      setShowPremium(true);
    }
  }, [swipeCount, showPremium, effectiveThreshold]);

  return (
    <Screen edges={['top']}>
      {/* HEADER */}
      <MainHeader
        showBack
        onBackPress={() => navigation.goBack()}
        onBellPress={() => navigation.navigate('NotificationsScreen')}
      />

      {/* ⬇️ THIS IS THE CRITICAL FIX */}
      <View style={{ flex: 1, position: 'relative', marginBottom: 60, borderRadius: 20, overflow: 'hidden' }}>
        <SwipeDeck
          data={deck}
          initialIndex={0}
          disabled={showPremium}
          onSwipeLeft={() => setSwipeCount(c => c + 1)}
          onSwipeRight={async p => {
            setSwipeCount(c => c + 1);
            try {
              const res = await apiService.swipeRight(Number(p.id));
              if (res.matched) setShowMatch(true);
            } catch (e) {
              console.warn('swipeRight error', e);
              // still show match if likedYou was set locally
              if (p.likedYou) setShowMatch(true);
            }
          }}
          onSuperLike={() => setSwipeCount(c => c + 1)}
          renderDetails={profile => <DetailsPanel profile={profile} />}
          onViewDetails={profile => navigation.navigate('UserDetailScreen', { profile: profile.fullData ?? profile })}
          onDeckEmpty={() => {
            setTimeout(() => {
              swipeCountRef.current >= effectiveThreshold
                ? setShowPremium(true)
                : navigation.goBack();
            }, 30);
          }}
        />
      </View>

      <MatchModal visible={showMatch} onClose={() => setShowMatch(false)} />
      <PremiumModal
        visible={showPremium}
        onClose={() => setShowPremium(false)}
        onUnlock={() => navigation.navigate('PlansScreen')}
        onBack={() => navigation.goBack()}
      />
    </Screen>
  );
}

/* ---------------- DETAILS PANEL ---------------- */

function DetailsPanel({ profile }: { profile: Profile }) {
  // const { width } = useWindowDimensions();
  const labelFont = 12;
  const valueFont = 14;
  const bodyFont = 13;

  return (
    <View style={styles.panel}>
      <View style={styles.handle} />

      <View style={styles.badgesRow}>
        <Icon name="linkedin" size={16} color="#4da3ff" />
        <Icon name="medal" size={16} color="#DD88CF" style={{ marginLeft: 8 }} />
        <View style={{ flex: 1 }} />
        {profile.verified && (
          <View style={styles.verified}>
            <Icon name="shield-check" size={14} color="#8CEAFF" />
            <Text style={[styles.verifiedText, { fontSize: labelFont }]}>Verified</Text>
          </View>
        )}
      </View>

      <Row label="Role" value={profile.role} l={labelFont} v={valueFont} />
      <Row label="Primary Domain" value={profile.industry} l={labelFont} v={valueFont} />
      <Row label="Availability" value="Full-time" l={labelFont} v={valueFont} />

      <Text style={[styles.section, { fontSize: labelFont }]}>Tech Stack</Text>
      <Text style={[styles.body, { fontSize: bodyFont }]}>
        Node.js · AWS · Payments · APIs
      </Text>

      <Text style={[styles.section, { fontSize: labelFont }]}>Looking for</Text>
      <Text style={[styles.body, { fontSize: bodyFont }]}>
        Early-stage founder to build MVP and scale
      </Text>
    </View>
  );
}

function Row({ label, value, l, v }: any) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { fontSize: l }]}>{label}</Text>
      <Text style={[styles.value, { fontSize: v }]}>{value}</Text>
    </View>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.card,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    paddingTop: 20,
    display: 'flex',
    position: 'relative',
    marginBottom: 10,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#ffffff30',
    marginBottom: 20,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  verifiedText: {
    color: colors.textPrimary,
    marginLeft: 4,
    fontFamily: typography.fonts.medium,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  label: {
    color: '#B3AED5',
    fontFamily: typography.fonts.medium,
  },
  value: {
    color: colors.textPrimary,
    fontFamily: typography.fonts.bold,
  },
  section: {
    marginTop: 10,
    color: '#B3AED5',
    fontFamily: typography.fonts.medium,
  },
  body: {
    color: colors.textPrimary,
    fontFamily: typography.fonts.regular,
    marginTop: 4,
  },
});
