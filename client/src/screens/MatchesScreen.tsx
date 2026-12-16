import React, {useCallback, useState} from 'react';
import {FlatList, Text, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import Screen from '../components/Screen';
import PersonCard from '../components/PersonCard';
import {Action, form} from '../components/MatchingForm';
import {Match, matching, message} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

export default function MatchesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [rows, setRows] = useState<Match[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    let live = true;
    setBusy(true);
    setError('');
    matching.matches().then(list => {if (live) setRows(list);}).catch(e => {if (live) setError(message(e));})
      .finally(() => {if (live) setBusy(false);});
    return () => {live = false;};
  }, [attempt]));
  return <Screen><FlatList contentContainerStyle={form.page} data={rows} keyExtractor={row => row.id}
    ListHeaderComponent={<View style={{gap: 12}}><Text style={form.title}>Matches</Text>
      <Action title="Refresh" disabled={busy} onPress={() => setAttempt(a => a + 1)}/>
      {!!error && <Text style={form.error}>{error}</Text>}{busy && <Text style={form.body}>Loading matches…</Text>}</View>}
    ListEmptyComponent={!busy && !error ? <Text style={form.body}>Your matches appear here when you both like each other.</Text> : null}
    renderItem={({item}) => <PersonCard person={item.receiver} role={item.receiver.roleSchema}>
      <Action title="View profile" onPress={() => navigation.navigate('UserDetailScreen', {personId: item.receiver.id})}/>
    </PersonCard>}/></Screen>;
}
