import React, {useRef, useState} from 'react';
import {Linking, Platform, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {BrowseRow} from '../components/BrowseControls';
import MainHeader from '../components/MainHeader';
import Screen from '../components/Screen';
import api from '../services/api';
import {message} from '../services/matching';
import {useAppDialog} from '../components/AppDialog';
import {Action, PasswordField, form} from '../components/MatchingForm';
import type {RootStackParamList} from '../navigation/types';

export default function SettingsScreen({navigation}:NativeStackScreenProps<RootStackParamList,'SettingsScreen'>) {
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const {showDialog, dialog} = useAppDialog();
  async function deleteAccount() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await api.request('/api/community/me', {method: 'DELETE', body: JSON.stringify({password})});
      await api.clearAuth();
      navigation.reset({index: 0, routes: [{name: 'LoginScreen'}]});
    } catch (e) {setError(message(e));}
    finally {lock.current = false; setBusy(false);}
  }
  return <Screen scroll contentContainerStyle={form.page}>
    <MainHeader showBack onBackPress={()=>navigation.goBack()} style={{paddingHorizontal:0}}/>
    <Text style={form.title}>Settings</Text>
    <BrowseRow icon="account-edit-outline" title="Edit profile" onPress={()=>navigation.navigate('EditProfileScreen')}/>
    
    <BrowseRow icon="crown-outline" title="View membership plans" onPress={()=>navigation.navigate('PlansScreen')}/>
    <BrowseRow icon="crown-outline" title="Subscription history" onPress={()=>navigation.navigate('SubscriptionHistoryScreen')}/>
    {Platform.OS === 'android' && <BrowseRow icon="bell-outline" title="Notification settings" onPress={()=>{void Linking.openSettings().catch(()=>{});}}/>}
    <Text style={[form.label,{marginTop:6}]}>Help &amp; policies</Text>
    <BrowseRow icon="help-circle-outline" title="Frequently asked questions" onPress={()=>navigation.navigate('ContentScreen',{kind:'faq'})}/>
    <BrowseRow icon="file-document-outline" title="Terms of Service" onPress={()=>navigation.navigate('ContentScreen',{kind:'terms'})}/>
    <BrowseRow icon="shield-lock-outline" title="Privacy Policy" onPress={()=>navigation.navigate('ContentScreen',{kind:'privacy'})}/>
    {confirming ? <View style={form.card}>
      <Text style={form.label}>Permanently delete your account?</Text>
      <Text style={form.body}>Your profile, matches, chats and uploaded files will be removed. Your matches will lose their copies of these conversations. This cannot be undone.</Text>
      <PasswordField accessibilityLabel="Current password" placeholder="Current password" autoComplete="current-password"
        value={password} onChangeText={setPassword} editable={!busy}/>
      {!!error && <Text accessibilityLiveRegion="polite" style={form.error}>{error}</Text>}
      <Action title="Delete permanently" disabled={!password || busy} busy={busy} onPress={() =>
        showDialog('Delete permanently?', 'This is the last step before your account is erased.', [
          {text:'Cancel', style:'cancel'}, {text:'Delete my account', style:'destructive', onPress:deleteAccount},
        ])}/>
      <Action title="Keep my account" disabled={busy} onPress={() => {setConfirming(false); setPassword(''); setError('');}}/>
    </View> : <BrowseRow icon="delete-outline" title="Delete my account" onPress={() => setConfirming(true)}/>}
    {dialog}
  </Screen>;
}
