import React, { useCallback, useState } from 'react';
import { View, Text, Image, StyleSheet, ImageBackground } from 'react-native';
import Screen from '../components/Screen';
import {Action} from '../components/MatchingForm';
import MainHeader from '../components/MainHeader';
import apiService, { User } from '../services/api';
import { useFocusEffect } from '@react-navigation/native';

function getInitials(name?: string): string {
  if (!name) return '';
  return name.trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase();
}

export default function HomeScreen({ navigation }: { navigation: any }) {
  const [user, setUser] = useState<User | null>(null);

  useFocusEffect(
    useCallback(() => {
      // Refresh from API so presigned URLs are always valid
      apiService.refreshUser()
        .then(setUser)
        .catch(() => apiService.getUser().then(setUser).catch(() => {}));
    }, [])
  );

  const initials = getInitials(user?.fullName);
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  return (
    <Screen scroll contentContainerStyle={{paddingBottom: 8}}>
            {/* Header Row */}
            <MainHeader />

          {/* Welcome / Profile Row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, marginTop: 8, marginBottom: 14 }}>
            <View style={{
              width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: '#fff',
              marginRight: 12, backgroundColor: '#6A00A3', alignItems: 'center', justifyContent: 'center',
              overflow: 'hidden',
            }}>
              {user?.profilePhotoUrl ? (
                <Image source={{ uri: user.profilePhotoUrl }} style={{ width: 48, height: 48, borderRadius: 24 }} />
              ) : (
                <Text style={{ color: '#fff', fontFamily: 'Inter-Bold', fontSize: 16 }}>{initials}</Text>
              )}
            </View>
            <View>
              <Text style={{ color: '#fff', fontSize: 16, fontFamily: 'Inter-Medium' }}>Hi, {firstName} 👋</Text>
              <Text style={{ color: '#C8C8E4', fontSize: 13, fontFamily: 'Inter-Regular' }}>
                {user?.role ? user.role : "Let's Get You Ready To Make Your First Connection."}
              </Text>
            </View>
          </View>

          {/* Purple Card */}
          <ImageBackground
            source={require('../assets/images/bg-card.png')}
            style={styles.banner}
            imageStyle={styles.bannerImage}
            resizeMode="cover"
          >
            <View style={styles.textWrap}>
              <Text style={styles.title}>
                Build With People Who Mean Business.
              </Text>
              <Text style={styles.subtitle}>
                Discover people whose profiles match what you’re looking for.
              </Text>
            </View>

            <Image
              source={require('../assets/images/people-illustration.png')}
              style={styles.image}
              resizeMode="contain"
            />
          </ImageBackground>

          {/* Matches */}
          <View style={{padding: 18, gap: 12}}>
            <Action title="Discover profiles" active onPress={() => navigation.navigate("Discover")}/>
            <Action title="View matches" onPress={() => navigation.navigate("Matches")}/>
          </View>




    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: 18,
    marginBottom: 22,
    padding: 18,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 120,
    overflow: 'hidden',
  },
  bannerImage: {
    borderRadius: 18,
  },
  textWrap: {
    flex: 1,
    paddingRight: 70,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'ZenDots-Regular',
    lineHeight: 22,
    marginBottom: 6,
    paddingRight: 45,
  },
  subtitle: {
    color: '#fff',
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    opacity: 0.95,
    lineHeight: 18,
    paddingRight: 55,
  },
  image: {
    width: 150,
    height: 150,
    position: 'absolute',
    right: -10,
    bottom: -12,
  },
});
