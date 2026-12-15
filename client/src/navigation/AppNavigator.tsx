import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SplashScreen from '../screens/SplashScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import OnboardingReason from '../screens/OnboardingReason';
import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import VerifyIdentityScreen from '../screens/VerifyIdentityScreen';
import RecordIntroVideoScreen from '../screens/RecordIntroVideoScreen';
import CreateProfileScreen from '../screens/CreateProfileScreen';
import MainTabNavigator from './MainTabNavigator';
import StartupOverviewScreen from '../screens/StartupOverviewScreen';
import VisionFuturePlanScreen from '../screens/VisionFuturePlanScreen';
import WebsiteLinksScreen from '../screens/WebsiteLinksScreen';
import MessagesScreen from '../screens/MessagesScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import SubscriptionHistoryScreen from '../screens/SubscriptionHistoryScreen';
import PlansScreen from '../screens/PlansScreen';
import ChatListsScreen from '../screens/ChatListsScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import BuilderProfileScreen from '../screens/BuilderProfileScreen';
import JoinerProfileScreen from '../screens/JoinerProfileScreen';
import InvestorProfileScreen from '../screens/InvestorProfileScreen';
import SwipeScreen from '../screens/SwipeScreen';
import UserDetailScreen from '../screens/UserDetailScreen';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();


export default function AppNavigator() {
  return (
    <Stack.Navigator id="RootStack" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="LoginScreen" component={LoginScreen} /> 
      {/* or */}
      <Stack.Screen name="SignupScreen" component={SignupScreen} />
      {/* after signup */}
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />

      <Stack.Screen name="OnboardingReason" component={OnboardingReason} />
      <Stack.Screen name="CreateProfileScreen" component={CreateProfileScreen} />
      
      <Stack.Screen name="VerifyIdentityScreen" component={VerifyIdentityScreen} />
      <Stack.Screen name="RecordIntroVideoScreen" component={RecordIntroVideoScreen} />
      {/* after onboarding */}
      <Stack.Screen name="MainTabNavigator" component={MainTabNavigator} />

      <Stack.Screen name="StartupOverviewScreen" component={StartupOverviewScreen} />
      <Stack.Screen name="VisionFuturePlanScreen" component={VisionFuturePlanScreen} />
      <Stack.Screen name="WebsiteLinksScreen" component={WebsiteLinksScreen} />
      
      <Stack.Screen name="MessagesScreen" component={MessagesScreen} />
      <Stack.Screen name="NotificationsScreen" component={NotificationsScreen} />
      <Stack.Screen name="SubscriptionHistoryScreen" component={SubscriptionHistoryScreen} />
      <Stack.Screen name="ChatListsScreen" component={ChatListsScreen} />
      <Stack.Screen name="PlansScreen" component={PlansScreen} />
      <Stack.Screen name="EditProfileScreen" component={EditProfileScreen} />
      <Stack.Screen name="BuilderProfileScreen" component={BuilderProfileScreen} />
      <Stack.Screen name="JoinerProfileScreen" component={JoinerProfileScreen} />
      <Stack.Screen name="InvestorProfileScreen" component={InvestorProfileScreen} />
      <Stack.Screen name="SwipeScreen" component={SwipeScreen} />
      <Stack.Screen name="UserDetailScreen" component={UserDetailScreen} />

    </Stack.Navigator>
  );
}
