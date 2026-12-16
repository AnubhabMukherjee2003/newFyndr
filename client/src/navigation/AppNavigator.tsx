import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import CommunityScreen from '../screens/CommunityScreen';
import ConversationScreen from '../screens/ConversationScreen';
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

const Stack = createNativeStackNavigator<RootStackParamList>();


export default function AppNavigator() {
  return (
    <Stack.Navigator initialRouteName="Splash" id="RootStack" screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Community" component={CommunityScreen}/>
      <Stack.Screen name="Conversation" component={ConversationScreen}/>
      <Stack.Screen name="TrustProfile" component={TrustProfileScreen}/>
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="LoginScreen" component={LoginScreen} /> 
      <Stack.Screen name="SignupScreen" component={SignupScreen} />
      <Stack.Screen name="OnboardingReason" component={OnboardingReason} />
      <Stack.Screen name="CreateProfileScreen" component={CreateProfileScreen} />
      <Stack.Screen name="MainTabNavigator" component={MainTabNavigator} />

      <Stack.Screen name="EditProfileScreen" component={EditProfileScreen} />
      <Stack.Screen name="UserDetailScreen" component={UserDetailScreen} />

    </Stack.Navigator>
  );
}
