import React, { useState } from 'react';
import { View, Text, Image, ImageBackground, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import LinearGradient from 'react-native-linear-gradient';
import Screen from '../components/Screen';
import AuthHeader from '../components/AuthHeader';
import { useRoute, useNavigation } from '@react-navigation/native';
import { colors, gradients, typography } from '../styles/tokens';
import apiService from '../services/api';

// Role accent colours
const ROLE_ACCENT: Record<string, string> = {
  builder:  '#B44BFF',
  joiner:   '#00D4FF',
  investor: '#FFB020',
};

function getInitials(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export default function UserDetailScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const profile = route.params?.profile;
  const [liking, setLiking] = useState(false);

  if (!profile) return null;

  // Support both FeedUser shape (from grid/matches) and old Profile shape (from SwipeDeck)
  const fullName: string = profile.fullName ?? profile.name ?? 'User';
  const role: string = profile.role ?? '';
  const bio: string | undefined = profile.bio;
  const photoUrl: string | undefined = profile.profilePhotoUrl ?? (typeof profile.image === 'string' ? profile.image : undefined);
  const matchScore: number | undefined = profile.matchScore ?? profile.matchPercent;
  const roleProfile: any = profile.roleProfile ?? null;
  const accent = ROLE_ACCENT[role] ?? '#B44BFF';
  const initials = getInitials(fullName);
  const hasPhoto = !!photoUrl;
  const roleLabel = role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Member';

  // Role-specific profile fields
  const city: string | undefined = roleProfile?.city;
  const startupName: string | undefined = roleProfile?.startupName;
  const fundingStatus: string | undefined = roleProfile?.fundingStatus;
  const revenueStatus: string | undefined = roleProfile?.revenueStatus;
  const availability: string | undefined = roleProfile?.availability;
  const currentRole: string | undefined = roleProfile?.currentRole ?? roleProfile?.designation;
  const yearsOfExp: number | undefined = roleProfile?.yearsOfExperience;

  async function handleConnect() {
    const userId = profile.id ?? profile.userId;
    if (!userId) return;
    setLiking(true);
    try {
      const res = await apiService.swipeRight(Number(userId));
      if (res.matched) {
        Alert.alert("🎉 It's a Match!", `You and ${fullName} liked each other!`, [
          { text: 'View Matches', onPress: () => navigation.navigate('MatchesScreen') },
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Liked!', `You liked ${fullName}.`, [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not record like');
    } finally {
      setLiking(false);
    }
  }

  return (
    <Screen scroll>
      <AuthHeader showBack />

      {/* Hero */}
      {hasPhoto ? (
        <ImageBackground
          source={{ uri: photoUrl! }}
          style={styles.heroImage}
          imageStyle={styles.heroImageStyle}
        >
          <LinearGradient
            colors={['transparent', 'rgba(24,18,50,0.7)', 'rgba(24,18,50,1)']}
            style={styles.heroGradient}
          />
          <HeroBadges role={role} accent={accent} roleLabel={roleLabel} verified={profile.verified} />
          <HeroNameArea fullName={fullName} role={role} city={city} accent={accent} matchScore={matchScore} />
        </ImageBackground>
      ) : (
        <View style={[styles.heroImage, { backgroundColor: accent + '22', alignItems: 'center', justifyContent: 'center' }]}>
          <View style={[styles.heroInitialsCircle, { borderColor: accent }]}>
            <Text style={[styles.heroInitialsText, { color: accent }]}>{initials}</Text>
          </View>
          <LinearGradient
            colors={['transparent', 'rgba(24,18,50,0.7)', 'rgba(24,18,50,1)']}
            style={styles.heroGradient}
          />
          <HeroBadges role={role} accent={accent} roleLabel={roleLabel} verified={profile.verified} />
          <HeroNameArea fullName={fullName} role={role} city={city} accent={accent} matchScore={matchScore} />
        </View>
      )}

      {/* Details Card */}
      <View style={styles.detailCard}>
        <Text style={[styles.sectionTitle, { color: accent }]}>About</Text>

        {bio ? (
          <>
            <Text style={styles.subSectionTitle}>Bio</Text>
            <Text style={styles.bodyText}>{bio}</Text>
          </>
        ) : null}

        {role === 'builder' && (
          <>
            {startupName && <DetailRow label="Startup" value={startupName} />}
            <DetailRow label="Funding Status" value={fundingStatus} />
            <DetailRow label="Revenue" value={revenueStatus} />
            <DetailRow label="City" value={city} />
          </>
        )}
        {role === 'joiner' && (
          <>
            <DetailRow label="Current Role" value={currentRole} />
            <DetailRow label="Experience" value={yearsOfExp !== undefined ? `${yearsOfExp} yrs` : undefined} />
            <DetailRow label="Availability" value={availability} />
            <DetailRow label="City" value={city} />
          </>
        )}
        {role === 'investor' && (
          <>
            <DetailRow label="City" value={city} />
          </>
        )}
        {!role && (
          <>
            <DetailRow label="Role" value={roleLabel} />
            <DetailRow label="Availability" value={availability || 'Full-time'} />
          </>
        )}
      </View>

      {/* Trust Score */}
      <View style={styles.trustCard}>
        <Text style={[styles.sectionTitle, { color: accent }]}>Trust Score</Text>
        <View style={styles.trustRow}>
          <TrustItem icon="card-account-details-outline" label="Govt ID" done={profile.govIdVerified !== false} />
          <TrustItem icon="linkedin" label="LinkedIn" done={profile.linkedinVerified !== false} />
          <TrustItem icon="video-outline" label="Intro Video" done={!!profile.introVideo} />
        </View>
        {typeof profile.seriousScale === 'number' && (
          <View style={styles.seriousRow}>
            <Text style={styles.seriousLabel}>Commitment Level</Text>
            <View style={styles.seriousDots}>
              {[1, 2, 3, 4].map(n => (
                <View key={n} style={[styles.dot, n <= profile.seriousScale ? styles.dotActive : styles.dotInactive]} />
              ))}
            </View>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.actionBtnOutline} activeOpacity={0.8} onPress={() => navigation.goBack()}>
          <Icon name="close" size={22} color="#FF4848" />
          <Text style={styles.actionBtnOutlineText}>Pass</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtnFilled}
          activeOpacity={0.85}
          onPress={handleConnect}
          disabled={liking}
        >
          <LinearGradient
            colors={[accent, accent + 'BB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.actionGradient}
          >
            {liking
              ? <ActivityIndicator color="#fff" size="small" />
              : <>
                  <Icon name="heart" size={22} color="#fff" style={{ marginRight: 6 }} />
                  <Text style={styles.actionBtnFilledText}>Connect</Text>
                </>
            }
          </LinearGradient>
        </TouchableOpacity>
      </View>

      <View style={{ height: 40 }} />
    </Screen>
  );
}

function HeroBadges({ role, accent, roleLabel, verified }: any) {
  return (
    <View style={styles.badgesRow}>
      <View style={[styles.roleBadge, { backgroundColor: accent + '33', borderColor: accent }]}>
        <Text style={[styles.roleBadgeText, { color: accent }]}>{roleLabel}</Text>
      </View>
      {verified && (
        <View style={styles.verifiedWrap}>
          <Icon name="shield-check" size={14} color="#8CEAFF" />
          <Text style={styles.verifiedLabel}>Verified</Text>
        </View>
      )}
    </View>
  );
}

function HeroNameArea({ fullName, role, city, accent, matchScore }: any) {
  return (
    <View style={styles.heroNameArea}>
      <Text style={styles.heroName}>{fullName}</Text>
      {!!city && <Text style={styles.heroSubtitle}>{city}</Text>}
      {typeof matchScore === 'number' && (
        <View style={[styles.matchPill, { borderColor: accent + '80', backgroundColor: accent + '33' }]}>
          <Text style={[styles.matchPercent, { color: accent }]}>{Math.round(matchScore)}%</Text>
          <Text style={[styles.matchText, { color: accent }]}> Match</Text>
        </View>
      )}
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function TrustItem({ icon, label, done }: { icon: string; label: string; done: boolean }) {
  return (
    <View style={styles.trustItem}>
      <View style={[styles.trustIconWrap, done ? styles.trustDone : styles.trustPending]}>
        <Icon name={done ? 'check' : icon} size={20} color={done ? '#4CAF50' : '#888'} />
      </View>
      <Text style={styles.trustLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroImage: { width: '100%', height: 380, position: 'relative' },
  heroImageStyle: { resizeMode: 'cover' },
  heroGradient: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 220 },
  heroInitialsCircle: {
    width: 120, height: 120, borderRadius: 60, borderWidth: 3,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    zIndex: 2,
  },
  heroInitialsText: { fontSize: 44, fontFamily: 'Inter-Bold' },
  badgesRow: {
    position: 'absolute', top: 16, left: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 5,
  },
  roleBadge: {
    paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: 14, borderWidth: 1,
  },
  roleBadgeText: { fontFamily: typography.fonts.bold, fontSize: 12 },
  verifiedWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#00000040', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12,
  },
  verifiedLabel: { color: '#8CEAFF', fontFamily: typography.fonts.medium, fontSize: 11, marginLeft: 4 },
  heroNameArea: { position: 'absolute', bottom: 20, left: 20, right: 20, zIndex: 5 },
  heroName: { color: '#fff', fontFamily: typography.fonts.display, fontSize: 30 },
  heroSubtitle: { color: colors.textSecondary, fontFamily: typography.fonts.medium, fontSize: 13, marginTop: 3 },
  matchPill: {
    marginTop: 10, paddingHorizontal: 16, paddingVertical: 7, borderRadius: 18,
    borderWidth: 1, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start',
  },
  matchPercent: { fontFamily: typography.fonts.bold, fontSize: 15 },
  matchText: { fontFamily: typography.fonts.medium, fontSize: 15 },
  detailCard: {
    backgroundColor: colors.card, marginHorizontal: 16, marginTop: -8,
    borderRadius: 20, padding: 20,
  },
  sectionTitle: { fontFamily: typography.fonts.bold, fontSize: 17, marginBottom: 12 },
  subSectionTitle: { color: '#B3AED5', fontFamily: typography.fonts.medium, fontSize: 13, marginTop: 12 },
  bodyText: { color: '#fff', fontFamily: typography.fonts.regular, fontSize: 14, marginTop: 4, lineHeight: 21 },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9,
    borderBottomWidth: 0.5, borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  rowLabel: { color: '#B3AED5', fontFamily: typography.fonts.medium, fontSize: 14 },
  rowValue: { color: '#fff', fontFamily: typography.fonts.bold, fontSize: 14, maxWidth: '60%', textAlign: 'right' },
  trustCard: {
    backgroundColor: colors.card, marginHorizontal: 16, marginTop: 14,
    borderRadius: 20, padding: 20,
  },
  trustRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 16 },
  trustItem: { alignItems: 'center' },
  trustIconWrap: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  trustDone: { backgroundColor: 'rgba(76,175,80,0.15)' },
  trustPending: { backgroundColor: 'rgba(255,255,255,0.08)' },
  trustLabel: { color: colors.textSecondary, fontFamily: typography.fonts.regular, fontSize: 12 },
  seriousRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 12, borderTopWidth: 0.5, borderTopColor: 'rgba(255,255,255,0.08)',
  },
  seriousLabel: { color: '#B3AED5', fontFamily: typography.fonts.medium, fontSize: 13 },
  seriousDots: { flexDirection: 'row', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotActive: { backgroundColor: '#B44BFF' },
  dotInactive: { backgroundColor: 'rgba(255,255,255,0.15)' },
  actionRow: {
    flexDirection: 'row', justifyContent: 'center', gap: 16,
    marginHorizontal: 16, marginTop: 20,
  },
  actionBtnOutline: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 2, borderColor: '#FF4848', borderRadius: 28,
    paddingVertical: 14, paddingHorizontal: 28,
  },
  actionBtnOutlineText: { color: '#FF4848', fontFamily: typography.fonts.bold, fontSize: 16, marginLeft: 6 },
  actionBtnFilled: { flex: 1, borderRadius: 28, overflow: 'hidden' },
  actionGradient: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 14, paddingHorizontal: 28, minHeight: 54,
  },
  actionBtnFilledText: { color: '#fff', fontFamily: typography.fonts.bold, fontSize: 16 },
});
