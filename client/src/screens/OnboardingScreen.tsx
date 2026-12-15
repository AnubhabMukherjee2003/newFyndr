import React from 'react';
import { View, Text, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import Swiper from 'react-native-swiper';
import LinearGradient from 'react-native-linear-gradient';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Screen from '../components/Screen';
import AuthHeader from '../components/AuthHeader';

type RootStackParamList = {
  Onboarding: undefined;
  SignupScreen: undefined;
};

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const slides = [
  {
    image: require('../assets/images/onboard1.png'),
    title: 'Create A Serious Profile',
    desc: 'Define Your Skills, Experience, And\nWorking Style Clearly.',
  },
  {
    image: require('../assets/images/onboard2.png'),
    title: 'Get Matched Intelligently',
    desc: 'Every Match Is Designed To Move A Startup Forward.',
  },
  {
    image: require('../assets/images/onboard3.png'),
    title: 'Talk, Validate, Build',
    desc: 'Have Real Conversations. Share Decks, Schedule Calls, And Pressure-Test Ideas Early.',
  },
];

export default function OnboardingScreen({ navigation }: Props) {
  const { width, height } = useWindowDimensions();

  // Responsive values
  const imageW = Math.min(280, width * 0.72);
  const imageH = Math.min(180, width * 0.44);
  const titleFont = width < 350 ? 20 : 26;
  const descFont = width < 350 ? 13 : 16;
  const dotBottom = Math.max(50, height * 0.13);
  const buttonWidth = width * 0.83;
  const buttonMargin = Math.max(34, height * 0.08);
  const buttonFont = width < 350 ? 15 : 18;
  const slidePaddingH = Math.max(12, width * 0.06);

  return (
    <Screen>
      <AuthHeader showBack />

      <Swiper
        loop={false}
        showsPagination={true}
        activeDotColor="#fff"
        dotColor="#444"
        paginationStyle={{ bottom: dotBottom }}
      >
        {slides.map((slide, idx) => (
          <View
            key={idx}
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              flex: 1,
              paddingHorizontal: slidePaddingH,
            }}
          >
            <Image
              source={slide.image}
              style={{
                width: imageW,
                height: imageH,
                borderRadius: imageW * 0.45,
                marginBottom: height * 0.04,
              }}
              resizeMode="cover"
            />
            <Text
              style={{
                color: 'white',
                fontSize: titleFont,
                fontFamily: 'ZenDots-Regular',
                textAlign: 'center',
                marginBottom: 10,
              }}
            >
              {slide.title}
            </Text>
            <Text
              style={{
                color: '#FFF',
                opacity: 0.8,
                fontFamily: 'Inter-Regular',
                fontSize: descFont,
                textAlign: 'center',
                lineHeight: descFont * 1.45,
              }}
            >
              {slide.desc}
            </Text>
          </View>
        ))}
      </Swiper>

      <TouchableOpacity
        style={{
          width: buttonWidth,
          borderRadius: 16,
          alignSelf: 'center',
          overflow: 'hidden',
          marginBottom: buttonMargin,
        }}
        activeOpacity={0.93}
        onPress={() => navigation.replace('SignupScreen')}
      >
        <LinearGradient
          colors={['#680083', '#D542FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ paddingVertical: height * 0.024, alignItems: 'center' }}
        >
          <Text style={{ color: 'white', fontSize: buttonFont, fontFamily: 'Inter-Bold' }}>Let's Start</Text>
        </LinearGradient>
      </TouchableOpacity>
    </Screen>
  );
}
