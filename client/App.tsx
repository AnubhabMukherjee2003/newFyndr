// @refresh reset
import React, {useCallback,useEffect,useRef,useState} from 'react';
import NotificationCenter from './src/components/NotificationCenter';
import type {Notice} from './src/services/notices';
import api from './src/services/api';
import {AppState, DeviceEventEmitter, Linking} from 'react-native';
import {pushBridge} from './src/services/pushNotifications';
import {isIdentityReturn} from './src/navigation/identityReturn';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { navigationRef } from './src/navigation/navigationRef';

export default function App() {
  const [screen,setScreen] = useState<{name:string;peer?:string;fromAuth?:boolean}>({name:'Splash'});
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

  const updateRoute = useCallback(()=>{
    const route = navigationRef.getCurrentRoute();
    if (route) {
      const peer = route.name === 'MessagesScreen' ? (route.params as {peer?:string}|undefined)?.peer : undefined;
      const fromAuth = route.name === 'ContentScreen' && (route.params as {fromAuth?:boolean}|undefined)?.fromAuth === true;
      setScreen(old=>old.name === route.name && old.peer === peer && old.fromAuth === fromAuth ? old : {name:route.name,peer,fromAuth});
    }
    void openPendingIdentity();
  },[openPendingIdentity]);
  const openNotice = useCallback((notice:Notice)=>{
    if (!navigationRef.isReady()) return;
    if (notice.kind === 'message' && notice.available && notice.actorId) {
      navigationRef.navigate('MessagesScreen',{peer:notice.actorId,name:notice.name});
    } else navigationRef.navigate('NotificationsScreen');
  },[]);
  const active = !screen.fromAuth && !['Splash','Onboarding','LoginScreen','SignupScreen','OnboardingReason','CreateProfileScreen'].includes(screen.name);
  useEffect(() => {
    const bridge = pushBridge();
    if (!active || !bridge) return;
    let live = true;
    async function openInbox() {
      const user = await api.getUser();
      const registration = await bridge!.getRegistration();
      if (live && user?.id && registration.owner === user.id && navigationRef.isReady() &&
          await bridge!.consumeOpen() && live) {
        navigationRef.navigate('NotificationsScreen');
      }
    }
    function resume() {
      void api.syncPushDevice();
      void openInbox().catch(() => {});
    }
    resume();
    const state = AppState.addEventListener('change', next => {if (next === 'active') resume();});
    const token = DeviceEventEmitter.addListener('MatchPushTokenChanged', () => {void api.syncPushDevice();});
    const opened = DeviceEventEmitter.addListener('MatchPushOpened', () => {void openInbox().catch(() => {});});
    return () => {live = false; state.remove(); token.remove(); opened.remove();};
  }, [active]);

  return (
    <SafeAreaProvider>
      <NotificationCenter active={active} peer={screen.peer} viewingInbox={screen.name==='NotificationsScreen'} onOpen={openNotice}>
        <NavigationContainer ref={navigationRef} onReady={updateRoute} onStateChange={updateRoute}>
          <AppNavigator />
        </NavigationContainer>
      </NotificationCenter>
    </SafeAreaProvider>
  );
}
