import React, { useCallback, useState } from 'react';
import { View, Text, Image, StyleSheet, ImageBackground } from 'react-native';
import {useCommunityAvailable} from '../services/capabilities';
import Screen from '../components/Screen';
import {browseCache} from '../services/browseCache';
import {type FeedPage, feedProfileParams, matching, message, type FeedItem, type Match} from '../services/matching';
import PersonCard from '../components/PersonCard';
import {Action, form} from '../components/MatchingForm';
import MainHeader from '../components/MainHeader';
import apiService, { User } from '../services/api';
import { useFocusEffect } from '@react-navigation/native';

function getInitials(name?: string): string {
  if (!name) return '';
  return name.trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase();
}

export default function HomeScreen({ navigation }: { navigation: any }) {
  const community = useCommunityAvailable();
  const [user, setUser] = useState<User | null>(null);

  const [suggestions, setSuggestions] = useState<FeedItem[] | null>(null);
  const [recent, setRecent] = useState<Match[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      setLoading(true); setError('');
      const recentMatches = (rows: Match[]) => rows.slice().sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 3);
      const page = browseCache.peek<FeedPage>('feed');
      const matches = browseCache.peek<Match[]>('matches');
      setSuggestions(page?.items.slice(0, 3) ?? null);
      setRecent(matches ? recentMatches(matches) : null);
      const me = browseCache.peek<User>('me');
      if (me) setUser(me);
      else void apiService.getUser().then(saved => {if (live && saved) setUser(current => current ?? saved);}).catch(() => {});
      Promise.allSettled([
        apiService.refreshUser().then(me => {if (live) setUser(me);}),
        matching.feed().then(result => {if (live) setSuggestions(result.items.slice(0, 3));}),
        matching.matches().then(rows => {if (live) setRecent(recentMatches(rows));}),
      ]).then(results => {
        if (!live) return;
        const failure = results.find(result => result.status === 'rejected');
        if (failure?.status === 'rejected') setError(message(failure.reason));
        setLoading(false);
      });
      return () => {live = false;};
    }, [attempt])
  );

  const initials = getInitials(user?.fullName);
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  return (
    <Screen scroll contentContainerStyle={{paddingBottom: 8}}>
            {/* Header Row */}
            <MainHeader onBellPress={community ? ()=>navigation.navigate('Community',{view:'notices'}) : undefined}/>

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
                {user?.roleSchema?.roleName || "Let's Get You Ready To Make Your First Connection."}
              </Text>
            </View>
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
                Discover people whose profiles match what you’re looking for.
              </Text>
            </View>

            <Image
              source={require('../assets/images/people-illustration.png')}
              style={styles.image}
              resizeMode="contain"
            />
          </ImageBackground>

          {/* Matches */}
          <View style={{padding: 18, gap: 12}}>
            {!!error && <><Text style={form.error}>{error}</Text><Action title="Try again" onPress={() => setAttempt(n => n + 1)}/></>}
            {loading && !suggestions && !recent && <Text style={form.body}>Loading profiles…</Text>}
            {suggestions && <>
                <Text style={form.label}>Suggested profiles</Text>
                {suggestions.length ? suggestions.map(row => <PersonCard key={row.candidate.id} person={row.candidate} role={row.candidate.role} score={row.score} tier={row.matchTier}>
                  <Action title="View profile" onPress={() => navigation.navigate('UserDetailScreen', feedProfileParams(row))}/>
                </PersonCard>) : <Text style={form.body}>You’re caught up on suggestions.</Text>}
              </>}
            {recent && <>
                <Text style={form.label}>Recent matches</Text>
                {recent.length ? recent.map(row => <PersonCard key={row.id} person={row.receiver} role={row.receiver.roleSchema}>
                  <Action title="View profile" onPress={() => navigation.navigate('UserDetailScreen', {personId: row.receiver.id})}/>
                </PersonCard>) : <Text style={form.body}>A match appears when you both like each other.</Text>}
              </>}
            <Action title="Discover profiles" active onPress={() => navigation.navigate("Discover")}/>
            <Action title="View matches" onPress={() => navigation.navigate("Matches")}/>
          </View>




    </Screen>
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
});
