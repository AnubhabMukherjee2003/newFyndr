import React, {useEffect} from 'react';
import api from './src/services/api';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { navigationRef } from './src/navigation/navigationRef';

export default function App() {
  useEffect(() => {
    api.onSessionExpired = () => {
      if (navigationRef.isReady()) navigationRef.resetRoot({index: 0, routes: [{name: 'LoginScreen'}]});
    };
    return () => { api.onSessionExpired = undefined; };
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer ref={navigationRef}>
        <AppNavigator />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
