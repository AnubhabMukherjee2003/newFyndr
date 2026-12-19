import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Screens
import HomeScreen from '../screens/HomeScreen';
import DiscoverScreen from '../screens/DiscoverScreen';
import MatchesScreen from '../screens/MatchesScreen';
import ProfileScreen from '../screens/ProfileScreen';

import type {MainTabParamList} from './types';
export type {MainTabParamList} from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
export default function MainTabNavigator() {
    const insets = useSafeAreaInsets();
    return (
        <Tab.Navigator
            id="MainTabs"
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarShowLabel: true,
                tabBarHideOnKeyboard: true,
                tabBarLabelStyle: {
                    fontSize: 11,
                    fontFamily: 'Inter-Medium',
                    marginBottom: 6,
                },
                tabBarStyle: {
                    height: 64 + insets.bottom, // Ensures extra space for nav bar
                    backgroundColor: '#15122B',
                    borderTopWidth: 0,
                    paddingBottom: insets.bottom, // Dynamic bottom padding!
                    // paddingTop: 6,
                    elevation: 1,
                },
                tabBarActiveTintColor: '#C43CFF',
                tabBarInactiveTintColor: '#9A95C7',
                tabBarIcon: ({ focused, color }) => {
                    let iconName = 'home';

                    switch (route.name) {
                        case 'Home':
                            iconName = focused ? 'home' : 'home-outline';
                            break;
                        case 'Discover':
                            iconName = focused ? 'compass' : 'compass-outline';
                            break;
                        case 'Matches':
                            iconName = focused ? 'account-multiple' : 'account-multiple-outline';
                            break;
                        case 'Profile':
                            iconName = focused ? 'account' : 'account-outline';
                            break;
                    }

                    return <Icon name={iconName} size={26} color={color} />;
                },
            })}
        >
            <Tab.Screen name="Home" component={HomeScreen} />
            <Tab.Screen name="Discover" component={DiscoverScreen} />
            <Tab.Screen name="Matches" component={MatchesScreen} />
            <Tab.Screen name="Profile" component={ProfileScreen} />
        </Tab.Navigator>
    );
}
