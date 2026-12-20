import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SettingsScreen from '../screens/SettingsScreen';
import ContentScreen from '../screens/ContentScreen';
import PlansScreen from '../screens/PlansScreen';
import SubscriptionHistoryScreen from '../screens/SubscriptionHistoryScreen';
import ChatListsScreen from '../screens/ChatListsScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import RecordIntroVideoScreen from '../screens/RecordIntroVideoScreen';
import SavedIntroVideoScreen from '../screens/SavedIntroVideoScreen';
import MessagesScreen from '../screens/MessagesScreen';
import TrustProfileScreen from '../screens/TrustProfileScreen';
import SplashScreen from '../screens/SplashScreen';
import OnboardingReason from '../screens/OnboardingReason';
import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import CreateProfileScreen from '../screens/CreateProfileScreen';
import MainTabNavigator from './MainTabNavigator';
import EditProfileScreen from '../screens/EditProfileScreen';
import UserDetailScreen from '../screens/UserDetailScreen';
import { RootStackParamList } from './types';
import IdentityVerificationScreen from '../screens/IdentityVerificationScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();


export default function AppNavigator() {
  return (
    <Stack.Navigator initialRouteName="Splash" id="RootStack" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SettingsScreen" component={SettingsScreen}/>
      <Stack.Screen name="ContentScreen" component={ContentScreen}/>
      <Stack.Screen name="PlansScreen" component={PlansScreen}/>
      <Stack.Screen name="SubscriptionHistoryScreen" component={SubscriptionHistoryScreen}/>
      <Stack.Screen name="ChatListsScreen" component={ChatListsScreen}/>
      <Stack.Screen name="NotificationsScreen" component={NotificationsScreen}/>
      <Stack.Screen name="RecordIntroVideoScreen" component={RecordIntroVideoScreen}/>
      <Stack.Screen name="SavedIntroVideoScreen" component={SavedIntroVideoScreen}/>
      <Stack.Screen name="MessagesScreen" component={MessagesScreen}/>
      <Stack.Screen name="TrustProfile" component={TrustProfileScreen}/>
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="LoginScreen" component={LoginScreen} /> 
      <Stack.Screen name="SignupScreen" component={SignupScreen} />
      <Stack.Screen name="IdentityVerificationScreen" component={IdentityVerificationScreen} />
      <Stack.Screen name="OnboardingReason" component={OnboardingReason} />
      <Stack.Screen name="CreateProfileScreen" component={CreateProfileScreen} />
      <Stack.Screen name="MainTabNavigator" component={MainTabNavigator} />

      <Stack.Screen name="EditProfileScreen" component={EditProfileScreen} />
      <Stack.Screen name="UserDetailScreen" component={UserDetailScreen} />

    </Stack.Navigator>
  );
}
