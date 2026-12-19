import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, AppState, Linking, Text, TouchableOpacity, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import tw from 'twrnc';
import Screen from '../components/Screen';
import MainHeader from '../components/MainHeader';
import apiService, {User} from '../services/api';

const statusLabel: Record<NonNullable<User['identityVerificationStatus']>, string> = {
  NOT_STARTED: 'Not started', PENDING: 'Pending', VERIFIED: 'Verified', FAILED: 'Failed', EXPIRED: 'Expired',
};

export default function IdentityVerificationScreen() {
  const [status, setStatus] = useState<NonNullable<User['identityVerificationStatus']>>('NOT_STARTED');
  const [busy, setBusy] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [message, setMessage] = useState('');

  const loadStatus = useCallback(async (refreshProvider = false) => {
    setBusy(true);
    try {
      const result = await apiService.getIdentityVerificationStatus(refreshProvider);
      setStatus(result.status);
      setMessage(result.isVerified ? 'Your identity was authenticated through Cashfree DigiLocker.' : '');
      await apiService.refreshUser(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not check verification status.');
    } finally { setBusy(false); }
  }, []);

  useFocusEffect(useCallback(() => { void loadStatus(); }, [loadStatus]));

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active' && hasStarted) {
        setHasStarted(false);
        void loadStatus(true);
      }
    });
    return () => sub.remove();
  }, [hasStarted, loadStatus]);

  const start = async () => {
    setBusy(true);
    setMessage('');
    try {
      const session = await apiService.startIdentityVerification();
      setStatus(session.status);
      setHasStarted(true);
      await Linking.openURL(session.redirectUrl);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not start verification.');
    } finally { setBusy(false); }
  };

  return <Screen scroll>
    <MainHeader />
    <View style={tw`px-6 py-8`}>
      <Text style={[tw`text-white text-2xl mb-3`, {fontFamily: 'Inter-Bold'}]}>Identity verification</Text>
      <Text style={[tw`text-white text-base mb-6`, {fontFamily: 'Inter-Regular', opacity: 0.82}]}>Cashfree will open DigiLocker to authenticate your identity and request Aadhaar consent. Fyndr does not download the document or save its demographic details.</Text>
      <View style={tw`rounded-2xl bg-white/10 p-5 mb-5`}>
        <Text style={[tw`text-white text-lg`, {fontFamily: 'Inter-SemiBold'}]}>Status: {statusLabel[status]}</Text>
        {status === 'VERIFIED' && <Text style={[tw`text-green-300 mt-2`, {fontFamily: 'Inter-Medium'}]}>✓ Identity verified</Text>}
      </View>
      {message ? <Text accessibilityRole="alert" style={tw`text-amber-200 mb-4`}>{message}</Text> : null}
      {busy ? <ActivityIndicator color="#D542FF" style={tw`my-4`}/> : status === 'PENDING' ? <TouchableOpacity onPress={() => void loadStatus(true)} style={tw`rounded-xl bg-purple-700 py-4 items-center`}><Text style={[tw`text-white font-bold`, {fontFamily: 'Inter-Bold'}]}>Check verification status</Text></TouchableOpacity> : status !== 'VERIFIED' ? <TouchableOpacity onPress={() => void start()} style={tw`rounded-xl bg-purple-700 py-4 items-center`}><Text style={[tw`text-white font-bold`, {fontFamily: 'Inter-Bold'}]}>{status === 'NOT_STARTED' ? 'Verify identity' : 'Try verification again'}</Text></TouchableOpacity> : null}
    </View>
  </Screen>;
}
