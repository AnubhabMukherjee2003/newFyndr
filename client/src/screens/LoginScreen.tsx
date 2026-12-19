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
    const [codeMessage,setCodeMessage]=useState('');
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
        setLoading(true);setCodeMessage('');
        try{
            await apiService.requestLoginEmailOtp(email.trim().toLowerCase());
            setOtpSent(true);setOtp('');
            setCodeMessage('If your email has a verified account, a sign-in code has been sent.');
        }catch(error){showDialog('Could not send code',error instanceof Error?error.message:'Try again.');}
        finally{setLoading(false);}
    }
    function switchMethod(){
        setMethod(current=>current==='password'?'otp':'password');
        setOtpSent(false);setOtp('');setCodeMessage('');setPassword('');
    }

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
                        onSubmitEditing={() => method==='password' ? passwordField.current?.focus() : void handleLogin()}
                        onChangeText={value=>{setEmail(value);setOtpSent(false);setOtp('');setCodeMessage('');}}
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
                </View>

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
                    <Text style={[tw`text-white mb-2`,{fontFamily:'Inter-Medium'}]}>Email verification code</Text>
                    <Field accessibilityLabel="Email sign-in code" value={otp} onChangeText={value=>setOtp(value.replace(/\D/g,'').slice(0,6))}
                        placeholder="6-digit code" keyboardType="number-pad" autoComplete="one-time-code" maxLength={6}
                        editable={!loading} onSubmitEditing={handleLogin}/>
                    <Text accessibilityLiveRegion="polite" style={tw`text-white/80 mt-2`}>{codeMessage}</Text>
                    <View style={tw`flex-row justify-between mt-2`}>
                      <TouchableOpacity disabled={loading} onPress={()=>{setOtpSent(false);setOtp('');setCodeMessage('');}}><Text style={tw`text-white underline py-3`}>Change email</Text></TouchableOpacity>
                      <TouchableOpacity disabled={loading} onPress={sendCode}><Text style={tw`text-white underline py-3`}>Resend code</Text></TouchableOpacity>
                    </View>
                </View> : <Text style={tw`text-white/80 mb-5 text-center`}>Receive a one-time sign-in code by email.</Text>}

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

                <TouchableOpacity accessibilityRole="button" disabled={loading} onPress={switchMethod} style={tw`items-center mb-6 py-2`}>
                  <Text style={[tw`text-white underline`,{fontFamily:'Inter-Medium'}]}>{method==='password'?'Log in with email OTP':'Log in with password'}</Text>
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
