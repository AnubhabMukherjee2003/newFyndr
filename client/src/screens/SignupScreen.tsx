import {Field, PasswordField, Spinner} from '../components/MatchingForm';
import {useAppDialog} from '../components/AppDialog';
import React, { useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image } from 'react-native';
import { useWindowDimensions } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Screen from '../components/Screen';
import { useNavigation, RouteProp } from '@react-navigation/native';
import tw from 'twrnc';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import AuthHeader from '../components/AuthHeader';
import AuthLegalLinks from '../components/AuthLegalLinks';
import apiService from '../services/api';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export default function SignupScreen({route}: {route?:RouteProp<RootStackParamList,'SignupScreen'>} = {}) {
    const {showDialog, dialog} = useAppDialog();
    const navigation = useNavigation<NavProp>();
    const resumedEmail=route?.params?.resumeEmail;
    const [email, setEmail] = useState(resumedEmail??'');
    const [fullName, setFullName] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [awaitingOtp, setAwaitingOtp] = useState(!!resumedEmail);
    const [signupOtp, setSignupOtp] = useState('');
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
            if (signedIn === 'verification-required') {
                setAwaitingOtp(true);
            } else if (signedIn) {
                navigation.reset({ index: 0, routes: [{ name: 'OnboardingReason' }] });
            } else {
                showDialog('Account created', 'Log in with your email and password.', [
                    {text: 'Log in', onPress: () => navigation.replace('LoginScreen')},
                ]);
            }
        } catch (error: any) {
            if (/already (exists|registered)/i.test(error.message)) {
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

    const handleVerifyOtp = async () => {
        if (!/^\d{6}$/.test(signupOtp)) { showDialog('Invalid code', 'Enter the six-digit code from your email.'); return; }
        setLoading(true);
        try {
            const signedIn = await apiService.verifySignupEmailOtp(email.trim().toLowerCase(), signupOtp);
            if (!signedIn) throw new Error('Could not complete sign in. Please try logging in.');
            navigation.reset({ index: 0, routes: [{ name: 'OnboardingReason' }] });
        } catch (error: any) {
            showDialog('Could not verify email', error.message || 'Check the code and try again.');
        } finally { setLoading(false); }
    };

    const handleResendOtp = async () => {
        setLoading(true);
        try {
            await apiService.resendSignupEmailOtp(email.trim().toLowerCase());
            showDialog('Code sent', 'If this address can receive a verification code, one has been sent.');
        } catch (error: any) {
            showDialog('Could not resend code', error.message || 'Please wait a moment and try again.');
        } finally { setLoading(false); }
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
                    {awaitingOtp ? "Verify email" : "Sign Up"}
                </Text>

                {awaitingOtp ? (
                  <View style={tw`w-full`}>
                    <Text style={[tw`text-white text-base mb-4 text-center`, {fontFamily: 'Inter-Regular'}]}>Enter the six-digit verification code sent to {email.trim().toLowerCase()}.</Text>
                    <Field value={signupOtp} onChangeText={value => setSignupOtp(value.replace(/\D/g, '').slice(0, 6))} accessibilityLabel="Signup email code" autoComplete="one-time-code" placeholder="6-digit email code" keyboardType="number-pad" maxLength={6} editable={!loading} style={[tw`w-full rounded-xl border px-4 py-4 text-white mb-5`, {borderColor: 'rgba(255,255,255,0.2)', backgroundColor: 'rgba(255,255,255,0.05)', fontFamily: 'Inter-Regular'}]} placeholderTextColor="#CCCCCC" />
                    <TouchableOpacity style={tw`rounded-2xl overflow-hidden mb-4`} onPress={handleVerifyOtp} disabled={loading}>
                      <LinearGradient colors={['#680083', '#D542FF']} start={{x: 0, y: 0}} end={{x: 1, y: 0}} style={tw`py-4 items-center`}>
                        {loading ? <Spinner label="Verifying…" color="white"/> : <Text style={[tw`text-white text-lg font-bold`, {fontFamily: 'Inter-Bold'}]}>Verify email</Text>}
                      </LinearGradient>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleResendOtp} disabled={loading} style={tw`py-3 items-center`}><Text style={[tw`text-white underline`, {fontFamily: 'Inter-Medium'}]}>Resend code</Text></TouchableOpacity>
                  </View>
                ) : <>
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
                    <PasswordField
                        accessibilityLabel="Password"
                        ref={passwordField}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="At least 8 characters"
                        placeholderTextColor="#CCCCCC"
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
                            <Spinner label="Creating account…" color="white"/>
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
                </>}

                <AuthLegalLinks disabled={loading} onOpen={kind=>navigation.navigate('ContentScreen',{kind,fromAuth:true})}/>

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
