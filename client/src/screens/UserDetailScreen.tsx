import React, {useEffect, useState} from 'react';
import {Text} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import Screen from '../components/Screen';
import {Action, form} from '../components/MatchingForm';
import PersonCard from '../components/PersonCard';
import {matching, message, PublicProfile} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

export default function UserDetailScreen({navigation, route}: NativeStackScreenProps<RootStackParamList, 'UserDetailScreen'>) {
  const [person, setPerson] = useState<PublicProfile | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setPerson(null);
    setError('');
    matching.publicProfile(route.params.personId).then(p => {if (live) setPerson(p);}).catch(e => {if (live) setError(message(e));});
    return () => {live = false;};
  }, [route.params.personId, attempt]);
  return <Screen scroll contentContainerStyle={form.page}>
    <Action title="Back" onPress={() => navigation.goBack()}/>
    {person ? <PersonCard person={person} role={person.roleSchema} details/> : error ?
      <><Text style={form.error}>{error}</Text><Action title="Try again" onPress={() => setAttempt(a => a + 1)}/></> :
      <Text style={form.body}>Loading profile…</Text>}
  </Screen>;
}
