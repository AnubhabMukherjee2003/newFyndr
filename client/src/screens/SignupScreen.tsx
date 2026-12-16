import {Field} from '../components/MatchingForm';
import {useAppDialog} from '../components/AppDialog';
import React, { useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image } from 'react-native';
import { useWindowDimensions } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Screen from '../components/Screen';
import { useNavigation } from '@react-navigation/native';
import tw from 'twrnc';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import AuthHeader from '../components/AuthHeader';
import apiService from '../services/api';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export default function SignupScreen() {
    const {showDialog, dialog} = useAppDialog();
    const navigation = useNavigation<NavProp>();
    const [email, setEmail] = useState('');
    const [fullName, setFullName] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const { width } = useWindowDimensions();
    const isSmall = width < 360;
    const passwordField = useRef<TextInput>(null);
    const emailField = useRef<TextInput>(null);


    const handleSignup = async () => {
        if (!email.trim() || !fullName.trim()) {
            showDialog('Error', 'Please fill all fields');
            return;
        }

        if (!email.includes('@')) {
            showDialog('Error', 'Please enter a valid email');
            return;
        }

        if (password.length < 8) {
            showDialog('Password too short', 'Use at least 8 characters.');
            return;
        }

        setLoading(true);
        try {
            const signedIn = await apiService.signup(fullName.trim(), email.trim().toLowerCase(), password);
            if (signedIn) {
                navigation.reset({ index: 0, routes: [{ name: 'OnboardingReason' }] });
            } else {
                showDialog('Account created', 'Log in with your email and password.', [
                    {text: 'Log in', onPress: () => navigation.replace('LoginScreen')},
                ]);
            }
        } catch (error: any) {
            if (error.message?.includes('already exists')) {
                showDialog(
                    'Account Exists',
                    'An account with this email already exists. Would you like to login?',
                    [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Login', onPress: () => navigation.navigate('LoginScreen') },
                    ]
                );
            } else {
                showDialog('Error', error.message || 'Could not create account');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen scroll>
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
                    <Field
                        value={fullName}
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => emailField.current?.focus()}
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
                    <Field
                        ref={emailField}
                        value={email}
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => passwordField.current?.focus()}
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
                    <Field
                        accessibilityLabel="Password"
                        ref={passwordField}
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
                            <Text accessibilityLiveRegion="polite" style={{color: '#fff', fontFamily: 'Inter-Medium', fontSize: 18}}>Creating account…</Text>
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
            {dialog}
        </Screen>
    );
}
