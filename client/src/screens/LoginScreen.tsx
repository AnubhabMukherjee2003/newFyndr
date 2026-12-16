import {Field} from '../components/MatchingForm';
import {useAppDialog} from '../components/AppDialog';
import {entryScreen} from '../services/matching';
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

export default function LoginScreen() {
    const {showDialog, dialog} = useAppDialog();
    const navigation = useNavigation<NavProp>();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const { width } = useWindowDimensions();
    const isSmall = width < 360;
    const passwordField = useRef<TextInput>(null);


    const handleLogin = async () => {
        if (!email.trim()) {
            showDialog('Error', 'Please enter your email');
            return;
        }

        if (!email.includes('@')) {
            showDialog('Error', 'Please enter a valid email');
            return;
        }

        if (!password) {
            showDialog('Password required', 'Enter your password to log in.');
            return;
        }

        setLoading(true);
        try {
            await apiService.login(email.trim().toLowerCase(), password);
            navigation.reset({ index: 0, routes: [{ name: await entryScreen(await apiService.getUser()) }] });
        } catch (error: any) {
            if (error.message?.includes('not found')) {
                showDialog(
                    'Account Not Found',
                    'No account found with this email. Would you like to sign up?',
                    [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Sign Up', onPress: () => navigation.navigate('SignupScreen') },
                    ]
                );
            } else {
                showDialog('Error', error.message || 'Could not log in');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <Screen scroll>
            <View style={[tw`items-center`, { paddingHorizontal: isSmall ? 12 : 24, paddingTop: 12 }]}>
                <AuthHeader showBack />

                {/* Illustration */}
                <Image
                    source={require('../assets/images/onboard1.png')}
                    style={{ width: Math.min(288, width * 0.75), height: Math.min(176, width * 0.46), borderRadius: 120, marginBottom: 8 }}
                    resizeMode="cover"
                />

                {/* Title */}
                <Text
                    style={[
                        tw`text-white text-3xl mb-10 text-center`,
                        { fontFamily: 'ZenDots-Regular' }
                    ]}
                >
                    Welcome To{'\n'}Match
                </Text>

                {/* Email input */}
                <View style={tw`w-full mb-4`}>
                    <Text
                        style={[
                            tw`text-white mb-2`,
                            { fontFamily: 'Inter-Medium' }
                        ]}
                    >
                        Enter Your Email
                    </Text>

                    <Field
                        value={email}
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => passwordField.current?.focus()}
                        onChangeText={setEmail}
                        placeholder="Enter your email"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        editable={!loading}
                        style={[
                            tw`w-full rounded-xl border px-4 py-4 text-white`,
                            {
                                borderColor: 'rgba(255,255,255,0.2)',
                                backgroundColor: 'rgba(255,255,255,0.05)',
                                fontFamily: 'Inter-Regular'
                            }
                        ]}
                    />
                </View>

                <View style={tw`w-full mb-6`}>
                    <Text style={[tw`text-white mb-2`, { fontFamily: 'Inter-Medium' }]}>Password</Text>
                    <Field
                        accessibilityLabel="Password"
                        ref={passwordField}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="Enter your password"
                        placeholderTextColor="#CCCCCC"
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="current-password"
                        editable={!loading}
                        returnKeyType="done"
                        onSubmitEditing={handleLogin}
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
                    onPress={handleLogin}
                    disabled={loading}
                >
                    <LinearGradient
                        colors={['#6A00A3', '#C43CFF']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={tw`py-4 items-center`}
                    >
                        {loading ? (
                            <Text accessibilityLiveRegion="polite" style={{color: '#fff', fontFamily: 'Inter-Medium', fontSize: 18}}>Logging in…</Text>
                        ) : (
                            <Text
                                style={[
                                    tw`text-white text-lg`,
                                    { fontFamily: 'Inter-Bold' }
                                ]}
                            >
                                Log in
                            </Text>
                        )}
                    </LinearGradient>
                </TouchableOpacity>

                {/* Footer */}
                    <Text
                        style={[
                            tw`text-white mt-auto mb-6`,
                            { opacity: 0.8, fontFamily: 'Inter-Regular' }
                        ]}
                    >
                        Don't have an account ?{' '}
                        <Text
                            style={[
                                tw`underline text-white`,
                                { fontFamily: 'Inter-Bold' }
                            ]}
                            onPress={() => navigation.navigate('SignupScreen')}
                        >
                            Sign up
                        </Text>
                    </Text>

                </View>
                {dialog}
            </Screen>
    );
}
