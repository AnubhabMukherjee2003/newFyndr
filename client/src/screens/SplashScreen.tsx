import React, { useEffect } from 'react';
import { View, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Background from '../components/Background';
import { RootStackParamList } from '../navigation/types';
import apiService from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export default function SplashScreen(props: Props) {
  const { navigation } = props;

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      // Wait a bit to show splash screen
      await new Promise(resolve => setTimeout(resolve, 2000));

      const isAuthenticated = await apiService.isAuthenticated();
      
      if (isAuthenticated) {
        // User is logged in, go to main app
        navigation.replace('MainTabNavigator');
      } else {
        // User not logged in, go to login
        navigation.replace('LoginScreen');
      }
    } catch (error) {
      console.error('Auth check error:', error);
      // On error, go to login
      navigation.replace('LoginScreen');
    }
  };

  return (
    <Background>
      <View style={styles.center}>
        <Image
          source={require('../assets/images/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <ActivityIndicator size="large" color="#fff" style={styles.loader} />
      </View>
    </Background>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: 320,
    height: 320,
  },
  loader: {
    marginTop: 20,
  },
});
