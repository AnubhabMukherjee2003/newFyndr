import React, {useEffect, useRef, useState} from 'react';
import {Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {browseCache} from '../services/browseCache';
import {useCommunityAvailable} from '../services/capabilities';
import Screen from '../components/Screen';
import {Action, form} from '../components/MatchingForm';
import MatchModal from '../components/MatchModal';
import PersonCard from '../components/PersonCard';
import {matching, message, PublicProfile} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

export default function UserDetailScreen({navigation, route}: NativeStackScreenProps<RootStackParamList, 'UserDetailScreen'>) {
  const community = useCommunityAvailable();
  const [person, setPerson] = useState<PublicProfile | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [sending, setSending] = useState(false);
  const [matched, setMatched] = useState(false);
  const lock = useRef(false);
  async function respond(action: 'like' | 'pass') {
    if (!person || !route.params.fromFeed || lock.current) return;
    lock.current = true; setSending(true); setError('');
    try {
      const result = await matching.interact(action, person.id);
      if (!navigation.isFocused()) return;
      if (action === 'like' && result.matched) setMatched(true);
      else navigation.goBack();
    } catch (e) {setError(message(e)); lock.current = false;}
    finally {setSending(false);}
  }
  useEffect(() => {
    let live = true;
    setPerson(browseCache.peek<PublicProfile>('person/' + route.params.personId) ?? null);
    setError('');
    matching.publicProfile(route.params.personId).then(p => {if (live) setPerson(p);}).catch(e => {if (live) setError(message(e));});
    return () => {live = false;};
  }, [route.params.personId, attempt]);
  return <Screen scroll contentContainerStyle={form.page}>
    <View style={form.row}>
      <Action title="Back" onPress={() => navigation.goBack()}/>
      <Text style={form.label}>Profile</Text>
    </View>
    {person ? <>
      <PersonCard person={person} role={person.roleSchema} details score={route.params.score}
        tier={route.params.matchTier} coverage={route.params.coverage}/>
      {community && <Action title="Trust profile & documents" onPress={()=>navigation.navigate('TrustProfile',{personId:person.id})}/>}
      {route.params.fromFeed && <>
        <View style={form.row}>
          <View style={{flex: 1}}><Action title="Pass" disabled={sending || matched} onPress={() => respond('pass')}/></View>
          <View style={{flex: 1}}><Action title="Like" disabled={sending || matched} active onPress={() => respond('like')}/></View>
        </View>
      </>}
      {!!error && <Text style={form.error}>{error}</Text>}
    </> : error ?
      <><Text style={form.error}>{error}</Text><Action title="Try again" onPress={() => setAttempt(a => a + 1)}/></> :
      <Text style={form.body}>Loading profile…</Text>}
    {matched && <MatchModal visible name={person?.name} onClose={() => navigation.goBack()} onMatches={() => {
      setMatched(false);
      navigation.popTo('MainTabNavigator', {screen: 'Matches'});
    }}/>}
  </Screen>;
}
