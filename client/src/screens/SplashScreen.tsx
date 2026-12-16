import {browseCache} from '../services/browseCache';
import {entryScreen} from '../services/matching';
import React, { useEffect, useState } from 'react';
import { Text, Image, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {Action, form} from '../components/MatchingForm';
import Screen from '../components/Screen';
import { RootStackParamList } from '../navigation/types';
import apiService from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export default function SplashScreen(props: Props) {
  const { navigation } = props;

  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError('');
    async function restore() {
      const signedIn = await apiService.isAuthenticated();
      const saved = signedIn ? await apiService.getUser() : null;
      if (!live) return;
      if (saved) await browseCache.restore(saved.id);
      if (!live) return;
      const current = signedIn ? await apiService.refreshUser(true).catch(e => {
        if (saved && e instanceof TypeError && /network|fetch|internet/i.test(e.message)) return saved;
        throw e;
      }) : null;
      const screen = signedIn ? await entryScreen(current) : 'LoginScreen';
      if (live) navigation.replace(screen);
    }
    restore().catch(e => { if (live) setError(e.message || 'Could not load your profile.'); });
    return () => {live = false;};
  }, [navigation, attempt]);

  return (
    <Screen scroll contentContainerStyle={styles.center}>
      <Image
        accessibilityLabel="Match logo"
        source={require('../assets/images/MATCH - LOGO.png')}
        style={styles.logo}
        resizeMode="contain"
      />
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
    width: '85%',
    maxWidth: 320,
    aspectRatio: 3.72,
  },
  loader: {
    marginTop: 20,
  },
});
