import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, Image, ScrollView, TextInput, StyleSheet, ImageBackground, Platform } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Screen from '../components/Screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MainHeader from '../components/MainHeader';
import apiService, { User, TrustBoard } from '../services/api';
import { useFocusEffect } from '@react-navigation/native';

function getInitials(name?: string): string {
  if (!name) return '?';
  return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export default function HomeScreen({ navigation }: { navigation: any }) {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<User | null>(null);
  const [trustBoard, setTrustBoard] = useState<TrustBoard | null>(null);

  useFocusEffect(
    useCallback(() => {
      // Refresh from API so presigned URLs are always valid
      apiService.refreshUser()
        .then(u => {
          setUser(u);
          if (u.trustBoard) setTrustBoard(u.trustBoard);
        })
        .catch(() => {
          // Fallback to cached data if network unavailable
          apiService.getUser().then(setUser).catch(() => {});
          apiService.getTrustBoard().then(setTrustBoard).catch(() => {});
        });
    }, [])
  );

  const initials = getInitials(user?.fullName);
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  return (
    <Screen scroll>

        <ScrollView
          contentContainerStyle={{ paddingTop: 0, paddingBottom: Math.max(8, insets.bottom / 2) }}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          keyboardShouldPersistTaps="handled"
        >
            {/* Header Row */}
            <MainHeader onBellPress={() => navigation.navigate('NotificationsScreen')} />

          {/* Welcome / Profile Row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, marginTop: 8, marginBottom: 14 }}>
            <View style={{
              width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: '#fff',
              marginRight: 12, backgroundColor: '#6A00A3', alignItems: 'center', justifyContent: 'center',
              overflow: 'hidden',
            }}>
              {user?.profilePhotoUrl ? (
                <Image source={{ uri: user.profilePhotoUrl }} style={{ width: 48, height: 48, borderRadius: 24 }} />
              ) : (
                <Text style={{ color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 }}>{initials}</Text>
              )}
            </View>
            <View>
              <Text style={{ color: '#fff', fontSize: 16, fontFamily: 'Inter-Medium' }}>Hi, {firstName} 👋</Text>
              <Text style={{ color: '#C8C8E4', fontSize: 13, fontFamily: 'Inter-Regular' }}>
                {user?.role ? user.role : "Let's Get You Ready To Make Your First Connection."}
              </Text>
            </View>
          </View>

          {/* Search Bar */}
          <View style={{
            backgroundColor: '#232045',
            borderRadius: 50,
            flexDirection: 'row',
            alignItems: 'center',
            marginHorizontal: 18,
            marginBottom: 14,
          }}>
            <Icon name="magnify" size={22} color="#c8c8e4" style={{ marginLeft: 14 }} />
            <TextInput
              placeholder="Search"
              placeholderTextColor="#bdbdde"
              style={{
                flex: 1,
                color: '#fff',
                fontSize: 15,
                fontFamily: 'Inter-Regular',
                paddingVertical: 12,
                paddingLeft: 12,
                paddingRight: 10,
              }}
            />
          </View>

          {/* Purple Card */}
          <ImageBackground
            source={require('../assets/images/bg-card.png')}
            style={styles.banner}
            imageStyle={styles.bannerImage}
            resizeMode="cover"
          >
            <View style={styles.textWrap}>
              <Text style={styles.title}>
                Build With People Who Mean Business.
              </Text>
              <Text style={styles.subtitle}>
                Verified profiles, clear intent, and founder-first matching—so
                conversations actually lead somewhere.
              </Text>
            </View>

            <Image
              source={require('../assets/images/people-illustration.png')}
              style={styles.image}
              resizeMode="contain"
            />
          </ImageBackground>

          {/* Trust Score Row */}
          <Text style={{
            color: '#fff', fontFamily: 'ZenDots-Regular', fontSize: 17,
            marginHorizontal: 18, marginBottom: 16, marginTop: 8
          }}>
            Build Your Trust Score
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 26 }}
            contentContainerStyle={{ paddingHorizontal: 18, gap: 12 }}
          >
            <TrustScoreBox
              image={require('../assets/images/linkedin.png')}
              label="Add LinkedIn Profile"
              cta="Connect"
              done={!!trustBoard?.linkedinUrl}
              onPress={() => navigation.navigate('VerifyIdentityScreen')}
            />
            <TrustScoreBox
              image={require('../assets/images/id.png')}
              label="Add Government ID"
              cta="Upload"
              done={!!trustBoard?.govIdFilekey}
              onPress={() => navigation.navigate('VerifyIdentityScreen')}
            />
            <TrustScoreBox
              image={require('../assets/images/select.png')}
              label="Add Commitment Level"
              cta="Select"
              done={!!trustBoard?.seriousScale}
              onPress={() => navigation.navigate('VerifyIdentityScreen')}
            />
            <TrustScoreBox
              image={require('../assets/images/linkedin.png')}
              label="Record Intro Video"
              cta="Record"
              done={!!trustBoard?.introVidKey}
              onPress={() => navigation.navigate('RecordIntroVideoScreen')}
            />
          </ScrollView>

          {/* Matches */}
          <Text style={{
            color: '#fff', fontFamily: 'ZenDots-Regular', fontSize: 17,
            marginHorizontal: 18, marginBottom: 10,
          }}>
            Potential Matches Are Waiting
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: 12, marginBottom: 24 }}
            contentContainerStyle={{ paddingRight: 12 }}
          >
            <MatchCard
              image={require('../assets/images/static-face.png')}
              name="Jenny Walter"
              topTags={["CTO", "Fintech", "Full-time"]}
              bottomTags={["Product", "SaaS", "Transitioning"]}
              locked
              onUnlock={() => navigation.navigate('SwipeScreen')}
            />
            <MatchCard
              image={require('../assets/images/static-face.png')}
              name="Alex Rivera"
              topTags={["Co-founder", "AI", "Part-time"]}
              bottomTags={["Growth", "B2B", "Exploring"]}
              locked
              onUnlock={() => navigation.navigate('SwipeScreen')}
            />
            <MatchCard
              image={require('../assets/images/static-face.png')}
              name="Maya Patel"
              topTags={["Designer", "Fintech", "Remote"]}
              bottomTags={["UX", "Mobile", "Open to chat"]}
              locked
              onUnlock={() => navigation.navigate('SwipeScreen')}
            />
          </ScrollView>


        </ScrollView>

    </Screen>
  );
}

// --- Trust Score Card ---
function TrustScoreBox({
  image,
  label,
  cta,
  done,
  onPress,
}: {
  image: any;
  label: string;
  cta: string;
  done?: boolean;
  onPress?: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={done ? undefined : onPress}
      activeOpacity={done ? 1 : 0.75}
      style={{
        backgroundColor: done ? '#0E2A1A' : '#232045',
        borderRadius: 16,
        width: 140,
        height: 120,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
        shadowColor: '#000',
        shadowOpacity: 0.13,
        shadowRadius: 12,
        elevation: 6,
        borderWidth: done ? 1 : 0,
        borderColor: done ? '#22C55E' : 'transparent',
      }}
    >
      <View style={{ position: 'relative' }}>
        <Image source={image} style={{ width: 36, height: 36, marginBottom: 10 }} resizeMode="contain" />
        {done && (
          <View style={{ position: 'absolute', top: -4, right: -4, backgroundColor: '#22C55E', borderRadius: 8, width: 16, height: 16, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={10} color="#fff" />
          </View>
        )}
      </View>
      <Text style={{ color: '#fff', fontFamily: 'Inter-Regular', fontSize: 12, textAlign: 'center', marginBottom: 6 }}>
        {label}
      </Text>
      {done ? (
        <Text style={{ color: '#22C55E', fontFamily: 'Inter-Bold', fontSize: 13 }}>Done ✓</Text>
      ) : (
        <Text style={{ color: '#B26CFF', fontFamily: 'Inter-Bold', fontSize: 14 }}>{cta}</Text>
      )}
    </TouchableOpacity>
  );
}

// --- Match Card ---
function MatchCard({
  image,
  name,
  topTags,
  bottomTags,
  locked,
  onUnlock,
}: {
  image: any;
  name: string;
  topTags: string[];
  bottomTags: string[];
  locked?: boolean;
  onUnlock?: () => void;
}) {
  return (
    <View style={styles.matchCard}>
      <View style={{ opacity: locked ? 0.35 : 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Image source={image} style={styles.matchAvatar} />
          <View style={{ flex: 1 }}>
            <Text style={styles.matchName}>{name}</Text>
            <Text style={styles.matchTags}>{topTags.join(' \u00B7 ')}</Text>
            <Text style={styles.matchTags}>{bottomTags.join(' \u00B7 ')}</Text>
          </View>
        </View>
      </View>
      {locked && (
        <TouchableOpacity style={styles.lockOverlay} activeOpacity={0.85} onPress={onUnlock}>
          <View style={styles.unlockPill}>
            <Icon name="lock" size={18} color="#F7B84A" style={{ marginRight: 8 }} />
            <Text style={styles.unlockText}>Unlock Matches</Text>
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: 18,
    marginBottom: 22,
    padding: 18,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 120,
    overflow: 'hidden',
  },
  bannerImage: {
    borderRadius: 18,
  },
  textWrap: {
    flex: 1,
    paddingRight: 70,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'ZenDots-Regular',
    lineHeight: 22,
    marginBottom: 6,
    paddingRight: 45,
  },
  subtitle: {
    color: '#fff',
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    opacity: 0.95,
    lineHeight: 18,
    paddingRight: 55,
  },
  image: {
    width: 150,
    height: 150,
    position: 'absolute',
    right: -10,
    bottom: -12,
  },
  matchCard: {
    width: 320,
    // height: 160,
    borderRadius: 22,
    backgroundColor: '#1E1B38',
    borderWidth: 1,
    borderColor: '#2A2548',
    marginRight: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 8,
    position: 'relative',
  },
  matchAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    marginRight: 16,
  },
  matchName: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 22,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  matchTags: {
    color: '#C8C8E4',
    fontFamily: 'Inter-Regular',
    fontSize: 15,
    marginTop: 2,
  },
  lockOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: 'rgba(30, 27, 56, 0.85)',
  },
  unlockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  unlockText: {
    color: '#1E1B38',
    fontFamily: 'Inter-Bold',
    fontSize: 16,
  },
});
