import {browseCache} from '../services/browseCache';
import {entryScreen} from '../services/matching';
import React, { useEffect, useState } from 'react';
import { Image, Text, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {Action, form} from '../components/MatchingForm';
import Screen from '../components/Screen';
import { RootStackParamList } from '../navigation/types';
import apiService, {HttpError, type User} from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

// A returning member can open their saved profile while the live check completes.
const cachedProfileWaitMs = 1500;

async function startupProfile(saved: User | null) {
  const fresh = apiService.refreshUser(true);
  if (!saved) return fresh;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([fresh, new Promise<User>(resolve => {
      timer = setTimeout(() => resolve(saved), cachedProfileWaitMs);
    })]);
  } catch (error) {
    if (error instanceof TypeError && /network|fetch|internet/i.test(error.message)) return saved;
    if (error instanceof HttpError && error.status === 408) return saved;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export default function SplashScreen(props: Props) {
  const { navigation } = props;

  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError('');
    async function restore() {
      const signedIn = await apiService.isAuthenticated();
      if (!live) return;
      if (!signedIn) {
        navigation.replace('LoginScreen');
        return;
      }
      const saved = await apiService.getUser();
      if (!live) return;
      if (saved) void browseCache.restore(saved.id);
      const current = await startupProfile(saved);
      if (!live) return;
      if (!saved) void browseCache.restore(current.id);
      const screen = await entryScreen(current);
      // Expiry can also arrive while reading the local onboarding marker.
      const authenticated = await apiService.isAuthenticated();
      if (live) navigation.replace(authenticated ? screen : 'LoginScreen');
    }
    restore().catch(e => { if (live) setError(e.message || 'Could not load your profile.'); });
    return () => {live = false;};
  }, [navigation, attempt]);

  return (
    <Screen scroll contentContainerStyle={styles.center}>
      <Image accessibilityLabel="Match" source={require('../assets/images/MATCH - LOGO.png')} style={styles.logo} resizeMode="contain"/>
      {error ? <><Text style={form.error}>{error}</Text><Action title="Try again" onPress={() => setAttempt(a => a + 1)}/><Action title="Sign in" onPress={() => navigation.replace("LoginScreen")}/></> : <Text accessibilityLiveRegion="polite" style={[form.body, styles.loader]}>Opening Match…</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: '76%',
    maxWidth: 300,
    aspectRatio: 3.72,
  },
  loader: {
    marginTop: 20,
  },
});
