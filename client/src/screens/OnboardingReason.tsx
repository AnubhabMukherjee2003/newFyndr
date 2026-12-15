import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Image, ScrollView, useWindowDimensions } from 'react-native';
import Screen from '../components/Screen';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { RootStackParamList } from '../navigation/types';
import LinearGradient from 'react-native-linear-gradient';
import apiService from '../services/api';
import { SafeAreaView } from 'react-native-safe-area-context';
import MainHeader from '../components/MainHeader';
import AuthHeader from '../components/AuthHeader';

const options = [
  "I have an idea, Looking for a co-founder", // builder
  "I want to join a startup ,Tech, product, growth, ops", //joiner
  "I invest in startups, Angel, VC, accelerator" //investor
];

const roleMap: Record<number, string> = {
  0: 'builder',
  1: 'joiner',
  2: 'investor',
};

type Props = NativeStackScreenProps<RootStackParamList, 'OnboardingReason'>;

export default function OnboardingReason(props: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const { navigation } = props;
  const { width, height } = useWindowDimensions();

  // Responsive values
  const paddingH = width * 0.06;
  const optionFont = width < 340 ? 14 : 16;
  const logoWidth = width * 0.36;
  const logoHeight = logoWidth * 0.3;
  const imageWidth = width * 0.75;
  const imageHeight = imageWidth * 0.55;
  const btnWidth = width * 0.83;
  const titleFont = width < 360 ? 21 : 28;

  return (
    <Screen scroll>
      <ScrollView
        contentContainerStyle={{
          paddingBottom: 28,
          paddingHorizontal: paddingH,
          alignItems: 'center',
          backgroundColor: 'transparent',
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
       <AuthHeader showBack={false} />
        {/* Top illustration/photo */}
        <View style={{ alignItems: 'center', marginVertical: height * 0.017 }}>
          <Image
            source={require('../assets/images/onboard.png')}
            style={{
              width: imageWidth,
              height: imageHeight,
              borderRadius: imageWidth / 2.3,
              marginBottom: height * 0.03,
            }}
          />
        </View>

        {/* Title */}
        <Text
          style={{
            color: 'white',
            fontSize: titleFont,
            textAlign: 'center',
            fontFamily: 'ZenDots-Regular',
            marginBottom: height * 0.04,
            lineHeight: titleFont * 1.2,
          }}
        >
          What Brings You{'\n'}Here?
        </Text>

        {/* Radio options */}
        <View style={{ width: '100%', gap: 16, marginBottom: height * 0.045 }}>
          {options.map((option, idx) => (
            <TouchableOpacity
              key={option}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderColor: selected === idx ? '#b76cf6' : '#444',
                borderWidth: 1,
                borderRadius: 14,
                paddingVertical: height * 0.023,
                paddingHorizontal: width * 0.035,
                marginBottom: 10,
                backgroundColor: selected === idx ? 'rgba(183,108,246,0.09)' : 'transparent',
              }}
              activeOpacity={0.8}
              onPress={() => setSelected(idx)}
            >
              <Icon
                name={selected === idx ? "radiobox-marked" : "radiobox-blank"}
                size={24}
                color={selected === idx ? "#b76cf6" : "#aaa"}
                style={{ marginRight: 16 }}
              />
              <Text
                style={{
                  color: 'white',
                  fontSize: optionFont,
                  flexShrink: 1,
                  fontFamily: 'Inter-Regular',
                }}
              >
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={{
            width: btnWidth,
            borderRadius: 16,
            alignSelf: 'center',
            overflow: 'hidden',
            marginBottom: height * 0.025,
            opacity: selected === null ? 0.5 : 1,
          }}
          activeOpacity={0.93}
          disabled={selected === null}
          onPress={async () => {
            if (selected === null) return;
            try {
              await apiService.updateCurrentUser({ role: roleMap[selected] } as any);
              await apiService.refreshUser();
            } catch (_) {}
            navigation.replace('CreateProfileScreen');
          }}
        >
          <LinearGradient
            colors={['#680083', '#D542FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ paddingVertical: height * 0.022, alignItems: 'center' }}
          >
            <Text style={{ color: 'white', fontSize: 18, fontFamily: 'Inter-Bold' }}>Continue</Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}
