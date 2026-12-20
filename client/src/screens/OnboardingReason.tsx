import {useAppDialog} from '../components/AppDialog';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import Screen from '../components/Screen';
import {Spinner, Action, form} from '../components/MatchingForm';
import api, {User} from '../services/api';
import {beginSetup, matching, message, Role} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

export default function OnboardingReason({navigation}: NativeStackScreenProps<RootStackParamList, 'OnboardingReason'>) {
  const {showDialog, dialog} = useAppDialog();
  const [roles, setRoles] = useState<Role[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const lock = useRef(false);
  const load = useCallback(async (force = false) => {
    setBusy(true);
    setError('');
    try {
      const [list, current] = await Promise.all([matching.roles(force), api.refreshUser(force)]);
      setRoles(list);
      setUser(current);
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function select(role: Role) {
    if (!user || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      // Continue setup for an unchanged role without reassigning it.
      const current = await api.refreshUser(true);
      if (current.roleSchema?.id !== user.roleSchema?.id) {
        setUser(current);
        throw Error('Your role has changed. Review your selection and try again.');
      }
      await beginSetup(user, role.id);
      if (current.roleSchema?.id !== role.id) await matching.assign(role.id);
      navigation.replace('CreateProfileScreen');
    } catch (e) { setError(message(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  function choose(role: Role) {
    if (user?.roleSchema && user.roleSchema.id !== role.id) {
      showDialog('Change role?', 'Your role profile fields, matching answers, unmatched incoming and outgoing likes (including Super Likes), and passes will be reset. Mutual matches and chats are kept. Match scores will update using your new answers. Daily swipe usage is retained.', [
        {text: 'Cancel', style: 'cancel'}, {text: 'Change role', style: 'destructive', onPress: () => select(role)},
      ]);
    } else { void select(role); }
  }
  return <Screen scroll contentContainerStyle={form.page}>
    <Text style={form.title}>Choose your role</Text>
    {busy && <Spinner label="Loading…"/>}
    {error ? <Text accessibilityLiveRegion="polite" style={form.error}>{error}</Text> : null}
    {!busy && !error && !roles.length && <Text style={form.body}>No active roles are available yet. Check again once a role has been published.</Text>}
    {roles.map(role => <View key={role.id} style={form.card}>
      <Text style={form.label}>{role.roleName}</Text>
      {!!role.description && <Text style={form.body}>{role.description}</Text>}
      <Action title={role.id === user?.roleSchema?.id ? 'Continue with current role' : 'Select ' + role.roleName} disabled={busy || !user} onPress={() => choose(role)}/>
    </View>)}
    {!busy && (!!error || !roles.length) && <Action title="Check again" onPress={() => load(true)}/>}
    {navigation.canGoBack() && <Action title="Back" disabled={busy} onPress={() => navigation.goBack()}/>}
    <Action title="Sign out" disabled={busy} onPress={async () => { await api.logout(); navigation.reset({index: 0, routes: [{name: 'LoginScreen'}]}); }}/>
    {dialog}
  </Screen>;
}
