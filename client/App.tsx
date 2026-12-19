import React, {useCallback,useEffect,useRef} from 'react';
import api from './src/services/api';
import {Linking} from 'react-native';
import {isIdentityReturn} from './src/navigation/identityReturn';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { navigationRef } from './src/navigation/navigationRef';

export default function App() {
  const pendingIdentityReturn=useRef(false);
  const openingIdentity=useRef(false);
  const openPendingIdentity=useCallback(async()=>{
    if(!pendingIdentityReturn.current || openingIdentity.current || !navigationRef.isReady())return;
    const current=navigationRef.getCurrentRoute()?.name;
    if(!current || ['Splash','Onboarding','LoginScreen','SignupScreen','OnboardingReason','CreateProfileScreen'].includes(current))return;
    openingIdentity.current=true;
    try{
      if(!await api.isAuthenticated())return;
      if(!navigationRef.isReady())return;
      const route=navigationRef.getCurrentRoute()?.name;
      if(!route || ['Splash','Onboarding','LoginScreen','SignupScreen','OnboardingReason','CreateProfileScreen'].includes(route))return;
      pendingIdentityReturn.current=false;
      navigationRef.navigate('IdentityVerificationScreen',{returnedAt:Date.now()});
    }catch{}finally{openingIdentity.current=false;}
  },[]);
  useEffect(()=>{
    let live=true;
    const receive=(url:string|null)=>{
      if(!live || !isIdentityReturn(url))return;
      pendingIdentityReturn.current=true;
      void openPendingIdentity();
    };
    const subscription=Linking.addEventListener('url',event=>receive(event.url));
    void Linking.getInitialURL().then(receive).catch(()=>{});
    return()=>{live=false;subscription.remove();};
  },[openPendingIdentity]);

  useEffect(() => {
    api.onSessionExpired = () => {
      if (navigationRef.isReady()) navigationRef.resetRoot({index: 0, routes: [{name: 'LoginScreen'}]});
    };
    return () => { api.onSessionExpired = undefined; };
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer ref={navigationRef} onReady={openPendingIdentity} onStateChange={openPendingIdentity}>
        <AppNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
