// @refresh reset
import {Field, PasswordField, Spinner} from '../components/MatchingForm';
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
import AuthLegalLinks from '../components/AuthLegalLinks';
import apiService, {HttpError} from '../services/api';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export default function LoginScreen() {
    const {showDialog, dialog} = useAppDialog();
    const navigation = useNavigation<NavProp>();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [method,setMethod]=useState<'password'|'otp'>('password');
    const [otpSent,setOtpSent]=useState(false);
    const [otp,setOtp]=useState('');
    const [resending, setResending] = useState(false);
    const [resent, setResent] = useState(false);
    const enteringCode = method === 'otp' && otpSent;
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

        if (method==='password' && !password) {
            showDialog('Password required', 'Enter your password to log in.');
            return;
        }

        if(method==='otp' && !otpSent){await sendCode();return;}
        if(method==='otp' && !/^\d{6}$/.test(otp)){showDialog('Invalid code','Enter the six-digit code from your email.');return;}
        setLoading(true);
        try {
            if(method==='otp')await apiService.loginWithEmailOtp(email.trim().toLowerCase(),otp);
            else await apiService.login(email.trim().toLowerCase(), password);
            navigation.reset({ index: 0, routes: [{ name: await entryScreen(await apiService.getUser()) }] });
        } catch (error: any) {
            if (error instanceof HttpError && error.code==='EMAIL_VERIFICATION_REQUIRED') {
                showDialog('Verify your email','Complete registration using the code sent to your email.',[
                    {text:'Cancel',style:'cancel'},{text:'Verify email',onPress:()=>navigation.navigate('SignupScreen',{resumeEmail:email.trim().toLowerCase()})},
                ]);
            } else if (error.message?.includes('not found')) {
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

    async function sendCode(){
        if(loading)return;
        if (otpSent) setResending(true);
        setLoading(true);
        try{
            await apiService.requestLoginEmailOtp(email.trim().toLowerCase());
            setOtpSent(true);setOtp('');
            setResent(otpSent);
        }catch(error){showDialog('Could not send code',error instanceof Error?error.message:'Try again.');}
        finally{setResending(false);setLoading(false);}
    }
    function switchMethod(){
        setMethod(current=>current==='password'?'otp':'password');
        setOtpSent(false);setOtp('');setResent(false);setPassword('');
    }

    return (
        <Screen scroll>
            <View style={[tw`items-center`, { paddingHorizontal: isSmall ? 12 : 24, paddingTop: 12 }]}>
                <AuthHeader showBack />

                {/* Illustration */}
                {!enteringCode && <Image
                    source={require('../assets/images/onboard1.png')}
                    style={{ width: Math.min(288, width * 0.75), height: Math.min(176, width * 0.46), borderRadius: 120, marginBottom: 8 }}
                    resizeMode="cover"
                />}

                {/* Title */}
                <Text
                    style={[
                        tw`text-white text-3xl mb-10 text-center`,
                        { fontFamily: 'ZenDots-Regular' }
                    ]}
                >
                    {enteringCode ? 'Check your email' : 'Welcome To\nMatch'}
                </Text>

                {enteringCode ? <View style={tw`w-full mb-5`}>
                    <Text style={tw`text-white/75 mb-2`}>Check your inbox for a 6-digit sign-in code.</Text>
                    <View style={tw`flex-row items-center flex-wrap`}>
                        <Text selectable style={[tw`text-white mr-3`, {flexShrink: 1, fontFamily: 'Inter-Medium'}]}>{email.trim().toLowerCase()}</Text>
                        <TouchableOpacity accessibilityRole="button" disabled={loading} style={tw`justify-center min-h-11`}
                            onPress={() => {setOtpSent(false); setOtp(''); setResent(false);}}>
                            <Text style={tw`text-purple-300`}>Change email</Text>
                        </TouchableOpacity>
                    </View>
                </View> : <View style={tw`w-full mb-4`}>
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
                        onSubmitEditing={() => method==='password' ? passwordField.current?.focus() : void handleLogin()}
                        onChangeText={value=>{setEmail(value);setOtpSent(false);setOtp('');setResent(false);}}
                        placeholder="Enter your email"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        editable={!loading && !(method==='otp' && otpSent)}
                        style={[
                            tw`w-full rounded-xl border px-4 py-4 text-white`,
                            {
                                borderColor: 'rgba(255,255,255,0.2)',
                                backgroundColor: 'rgba(255,255,255,0.05)',
                                fontFamily: 'Inter-Regular'
                            }
                        ]}
                    />
                </View>}

                {method==='password' ? <View style={tw`w-full mb-6`}>
                    <Text style={[tw`text-white mb-2`, { fontFamily: 'Inter-Medium' }]}>Password</Text>
                    <PasswordField
                        accessibilityLabel="Password"
                        ref={passwordField}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="Enter your password"
                        placeholderTextColor="#CCCCCC"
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
                </View> : otpSent ? <View style={tw`w-full mb-5`}>
                    <Text style={[tw`text-white mb-2`,{fontFamily:'Inter-Medium'}]}>Sign-in code</Text>
                    <Field accessibilityLabel="Email sign-in code" value={otp} onChangeText={value=>setOtp(value.replace(/\D/g,'').slice(0,6))}
                        autoFocus placeholder="6-digit code" keyboardType="number-pad" autoComplete="one-time-code" maxLength={6}
                        editable={!loading} onSubmitEditing={handleLogin}/>
                </View> : <Text style={tw`text-white/80 mb-5 text-center`}>Receive a one-time sign-in code by email.</Text>}

                <TouchableOpacity
                    style={[tw`rounded-2xl overflow-hidden`, { width: '80%', marginBottom: enteringCode ? 4 : 0, opacity: loading ? 0.7 : 1 }]}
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
                        {loading && !resending ? (
                            <Spinner label={method==='otp' && !otpSent ? "Sending code…" : "Logging in…"} color="white"/>
                        ) : (
                            <Text
                                style={[
                                    tw`text-white text-lg`,
                                    { fontFamily: 'Inter-Bold' }
                                ]}
                            >
                                {method==='otp' && !otpSent ? "Send code" : "Log in"}
                            </Text>
                        )}
                    </LinearGradient>
                </TouchableOpacity>

                {enteringCode && <View style={tw`items-center mb-3`}>
                    <TouchableOpacity accessibilityRole="button" disabled={loading} onPress={sendCode}
                        style={tw`min-h-11 px-4 justify-center`}>
                        <Text style={[tw`text-purple-300`, {fontFamily: 'Inter-Medium'}]}>{resending ? 'Resending…' : 'Resend code'}</Text>
                    </TouchableOpacity>
                    {resent && !resending && <Text accessibilityLiveRegion="polite" style={tw`text-white/75 text-center`}>Check your inbox for the latest code.</Text>}
                </View>}
                <View style={[tw`flex-row items-center`, {width: '80%', marginVertical: 14, gap: 12}]}>
                    <View style={{flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.18)'}}/>
                    <Text style={{color: '#BEB4CA', fontFamily: 'Inter-Medium', fontSize: 12}}>or</Text>
                    <View style={{flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.18)'}}/>
                </View>

                <TouchableOpacity accessibilityRole="button" disabled={loading} onPress={switchMethod}
                    style={[tw`items-center justify-center rounded-xl border`, {
                        width: '80%', minHeight: 46, paddingHorizontal: 12,
                        borderColor: 'rgba(224,179,252,0.45)', backgroundColor: 'rgba(224,179,252,0.06)',
                        opacity: loading ? 0.6 : 1,
                    }]}>
                    <Text style={{color: '#E0B3FC', fontFamily: 'Inter-Medium', textAlign: 'center'}}>
                        {method==='password'?'Log in with email OTP':'Log in with password'}
                    </Text>
                </TouchableOpacity>

                <View style={[tw`flex-row flex-wrap items-center justify-center mt-2`, {gap: 4}]}>
                    <Text style={{color: '#D5CBDE', fontFamily: 'Inter-Regular'}}>Don’t have an account?</Text>
                    <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('SignupScreen')}
                        style={tw`min-h-11 justify-center`}>
                        <Text style={{color: '#E0B3FC', fontFamily: 'Inter-Bold'}}>Sign up</Text>
                    </TouchableOpacity>
                </View>
                <AuthLegalLinks disabled={loading} onOpen={kind=>navigation.navigate('ContentScreen',{kind,fromAuth:true})}/>
                </View>
                {dialog}
            </Screen>
    );
}
