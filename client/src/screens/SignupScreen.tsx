import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, Alert, ActivityIndicator } from 'react-native';
import { useWindowDimensions } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Screen from '../components/Screen';
import { useNavigation } from '@react-navigation/native';
import tw from 'twrnc';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import AuthHeader from '../components/AuthHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiService from '../services/api';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export default function SignupScreen() {
    const navigation = useNavigation<NavProp>();
    const [email, setEmail] = useState('');
    const [fullName, setFullName] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const { width } = useWindowDimensions();
    const isSmall = width < 360;
    const insets = useSafeAreaInsets();

    const handleSignup = async () => {
        if (!email.trim() || !fullName.trim()) {
            Alert.alert('Error', 'Please fill all fields');
            return;
        }

        if (!email.includes('@')) {
            Alert.alert('Error', 'Please enter a valid email');
            return;
        }

        if (password.length < 8) {
            Alert.alert('Password too short', 'Use at least 8 characters.');
            return;
        }

        setLoading(true);
        try {
            const signedIn = await apiService.signup(fullName.trim(), email.trim().toLowerCase(), password);
            if (signedIn) {
                navigation.reset({ index: 0, routes: [{ name: 'OnboardingReason' }] });
            } else {
                navigation.replace('LoginScreen');
                Alert.alert('Account created', 'Log in with your email and password.');
            }
        } catch (error: any) {
            if (error.message?.includes('already exists')) {
                Alert.alert(
                    'Account Exists',
                    'An account with this email already exists. Would you like to login?',
                    [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Login', onPress: () => navigation.navigate('LoginScreen') },
                    ]
                );
            } else {
                Alert.alert('Error', error.message || 'Could not create account');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen scroll keyboardOffset={insets.top + 56}>
            <AuthHeader showBack />
            <View style={[tw`items-center`, { paddingHorizontal: isSmall ? 12 : 24, paddingTop: 12 }]}>
                {/* Illustration */}
                <Image
                    source={require('../assets/images/onboard-4.png')}
                    style={[tw`rounded-full mb-6`, { width: Math.min(248, width * 0.7), height: Math.min(144, width * 0.42) }]}
                    resizeMode="cover"
                />

                {/* Title */}
                <Text
                    style={[
                        tw`text-white text-2xl mb-10 mt-3 text-center`,
                        { fontFamily: 'ZenDots-Regular' }
                    ]}
                >
                    Sign Up
                </Text>

                {/* Full Name input */}
                <View style={tw`w-full mb-4`}>
                    <Text style={[
                        tw`text-white text-[15px] mb-2`,
                        { opacity: 0.9, fontFamily: 'Inter-Medium' }
                    ]}>
                        Full Name
                    </Text>
                    <TextInput
                        value={fullName}
                        onChangeText={setFullName}
                        placeholder="Enter your full name"
                        autoCapitalize="words"
                        editable={!loading}
                        style={[
                            tw`w-full rounded-xl border px-4 py-4 text-white`,
                            {
                                borderColor: 'rgba(255,255,255,0.2)',
                                backgroundColor: 'rgba(255,255,255,0.05)',
                                fontFamily: 'Inter-Regular'
                            }
                        ]}
                        placeholderTextColor="#CCCCCC"
                    />
                </View>

                {/* Email input */}
                <View style={tw`w-full mb-4`}>
                    <Text style={[
                        tw`text-white text-[15px] mb-2`,
                        { opacity: 0.9, fontFamily: 'Inter-Medium' }
                    ]}>
                        Email
                    </Text>
                    <TextInput
                        value={email}
                        onChangeText={setEmail}
                        placeholder="Enter your email"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        editable={!loading}
                        style={[
                            tw`w-full rounded-xl border px-4 py-4 text-white`,
                            {
                                borderColor: 'rgba(255,255,255,0.2)',
                                backgroundColor: 'rgba(255,255,255,0.05)',
                                fontFamily: 'Inter-Regular'
                            }
                        ]}
                        placeholderTextColor="#CCCCCC"
                    />
                </View>

                <View style={tw`w-full mb-6`}>
                    <Text style={[tw`text-white mb-2`, { fontFamily: 'Inter-Medium' }]}>Password</Text>
                    <TextInput
                        accessibilityLabel="Password"
                        value={password}
                        onChangeText={setPassword}
                        placeholder="At least 8 characters"
                        placeholderTextColor="#CCCCCC"
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="new-password"
                        editable={!loading}
                        returnKeyType="done"
                        onSubmitEditing={handleSignup}
                        style={[tw`w-full rounded-xl border px-4 py-4 text-white`, {
                            borderColor: 'rgba(255,255,255,0.2)',
                            backgroundColor: 'rgba(255,255,255,0.05)',
                            fontFamily: 'Inter-Regular'
                        }]}
                    />
                </View>

                <TouchableOpacity
                    style={[tw`rounded-2xl overflow-hidden mb-8`, { width: '80%', opacity: loading ? 0.7 : 1 }]}
                    activeOpacity={0.92}
                    onPress={handleSignup}
                    disabled={loading}
                >
                    <LinearGradient
                        colors={['#680083', '#D542FF']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={tw`py-4 items-center`}
                    >
                        {loading ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={[
                                tw`text-white text-lg font-bold`,
                                { fontFamily: 'Inter-Bold' }
                            ]}>
                                Create account
                            </Text>
                        )}
                    </LinearGradient>
                </TouchableOpacity>

                {/* Login link */}
                <Text style={[
                    tw`text-white text-base mt-auto mb-6`,
                    { opacity: 0.8, fontFamily: 'Inter-Regular' }
                ]}>
                    Already have an account?{' '}
                    <Text
                        style={[
                            tw`underline text-white`,
                            { fontFamily: 'Inter-Bold' }
                        ]}
                        onPress={() => navigation.navigate('LoginScreen')}
                    >
                        Login
                    </Text>
                </Text>
            </View>
        </Screen>
    );
}
