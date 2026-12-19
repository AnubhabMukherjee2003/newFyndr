import {useAppDialog} from '../components/AppDialog';
import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import MainHeader from '../components/MainHeader';
import VerifiedBadge from '../components/VerifiedBadge';
import {browseCache} from '../services/browseCache';
import {useCommunityAvailable} from '../services/capabilities';
import Screen from '../components/Screen';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import { gradients } from '../styles/tokens';
import apiService, { User } from '../services/api';
import { RootStackParamList } from '../navigation/types';

function getInitials(name?: string): string {
  if (!name) return '';
  return name.trim().split(/\s+/).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase();
}

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export default function ProfileScreen() {
  const community = useCommunityAvailable();
    const {showDialog, dialog} = useAppDialog();
    const nav = useNavigation<NavProp>();
    const [user, setUser] = useState<User | null>(null);

    useFocusEffect(
        useCallback(() => {
            let live = true;
            const user = browseCache.peek<User>('me');
            if (user) setUser(user);
            else apiService.getUser().then(saved => {if (live && saved) setUser(current => current ?? saved);}).catch(() => {});
            apiService.refreshUser().then(current => {if (live) setUser(current);}).catch(() => {});
            return () => { live = false; };
        }, [])
    );

    const initials = getInitials(user?.fullName);

    const handleLogout = async () => {
        showDialog('Log Out', 'Are you sure you want to log out?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Log Out',
                style: 'destructive',
                onPress: async () => {
                    await apiService.logout();
                    nav.reset({ index: 0, routes: [{ name: 'LoginScreen' }] });
                },
            },
        ]);
    };
    return (
            <Screen scroll>
                <MainHeader onBellPress={community ? ()=>nav.navigate('NotificationsScreen') : undefined}/>
                {/* Profile Picture with Edit */}
                <View style={styles.avatarContainer}>
                    <LinearGradient colors={gradients.newBadge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatarRing}>
                        <View style={[styles.avatarInner, { backgroundColor: '#6A00A3', alignItems: 'center', justifyContent: 'center' }]}>
                            {user?.profilePhotoUrl ? (
                                <Image
                                    source={{ uri: user.profilePhotoUrl }}
                                    style={styles.avatarImage}
                                />
                            ) : (
                                <Text style={{ color: '#fff', fontSize: 28, fontFamily: 'Inter-Bold' }}>{initials}</Text>
                            )}
                        </View>
                    </LinearGradient>
                    <TouchableOpacity style={styles.editIcon} onPress={() => nav.navigate('EditProfileScreen')} accessibilityRole="button" accessibilityLabel="Edit profile">
                        <Icon name="pencil" size={14} color="#7B21D8" />
                    </TouchableOpacity>
                </View>

                {/* Name */}
                {user && <View style={styles.nameRow}><Text style={styles.name}>{user.fullName}</Text>{user.isVerified && <VerifiedBadge size={25}/>}</View>}

                <View style={styles.divider} />

                {/* Action List */}
                <View style={styles.menuSection}>
                    <ProfileMenuItem icon="account-edit" color="#BC3AFF" label="Edit profile" onPress={() => nav.navigate("EditProfileScreen")} />
                    <ProfileMenuItem
                        icon={user?.isVerified ? "check-decagram" : "shield-check-outline"}
                        color={user?.isVerified ? "#54D890" : "#BC3AFF"}
                        label={user?.isVerified ? "Identity verified ✓" : "Verify identity"}
                        onPress={() => nav.navigate("TrustProfile")}
                    />
                    <ProfileMenuItem
                        icon="pencil"
                        color="#BC3AFF"
                        label={user?.roleSchema ? "Change role · " + user.roleSchema.roleName : "Choose your role"}
                        onPress={() => nav.navigate("OnboardingReason")}
                    />
                    <ProfileMenuItem icon="crown-outline" color="#DF89CF" label="Subscription history" onPress={()=>nav.navigate('SubscriptionHistoryScreen')}/>
                    <ProfileMenuItem disabled={!community} icon="shield-account" color="#BC3AFF" label="Trust profile & documents" onPress={()=>nav.navigate('TrustProfile')}/>
                    <ProfileMenuItem icon="cog-outline" color="#DF89CF" label="Settings" onPress={()=>nav.navigate('SettingsScreen')}/>
                    <Text style={styles.groupTitle}>Account settings</Text>
                    <ProfileMenuItem disabled={!community} icon="account-off" color="#FF839A" label="Deactivate account" onPress={()=>{
                        showDialog('Deactivate account?', 'Your profile will be hidden and you will be signed out.', [
                            {text:'Cancel',style:'cancel'}, {text:'Deactivate',style:'destructive',onPress:async()=>{
                                try{await apiService.request('/api/community/me/deactivate',{method:'POST'});await apiService.logout();nav.reset({index:0,routes:[{name:'LoginScreen'}]});}
                                catch(e){showDialog('Could not deactivate',e instanceof Error?e.message:'Try again.');}
                            }}]);
                    }}/>
                </View>

                <View style={styles.divider} />

                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                    <Icon name="logout" size={22} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.logoutText}>Log Out</Text>
                </TouchableOpacity>
                {dialog}
            </Screen>
    );
}

function ProfileMenuItem({
    icon,
    color,
    label,
    disabled = false,
    disabledHint = "Currently unavailable on this server",
    onPress,
}: {
    icon: string;
    color: string;
    label: string;
    disabled?: boolean;
    disabledHint?: string;
    onPress?: () => void;
}) {
    return (
        <TouchableOpacity style={styles.menuItem} accessibilityRole="button" accessibilityState={{disabled}}
            disabled={disabled} onPress={onPress}>
            <View style={[styles.menuIcon, { backgroundColor: color + '20' }]}>
                <Icon name={icon} size={22} color={color} />
            </View>
            <View style={{flex: 1}}>
                <Text style={styles.menuLabel}>{label}</Text>
                {disabled && <Text style={styles.availability}>{disabledHint}</Text>}
            </View>
        </TouchableOpacity>
    );
}


const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: 0,
    },
    avatarContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        position: 'relative',
        width: 132,
        height: 132,
        marginLeft: 'auto',
        marginRight: 'auto',
        marginTop: 26,
    },
    avatarRing: {
        width: 132,
        height: 132,
        borderRadius: 66,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 3,
    },
    avatarInner: {
        width: 126,
        height: 126,
        borderRadius: 63,
        backgroundColor: '#ffffff',
        padding: 3,
    },
    avatarImage: {
        width: '100%',
        height: '100%',
        borderRadius: 60,
    },
    editIcon: {
        position: 'absolute',
        bottom: 14,
        right: -6,
        backgroundColor: '#fff',
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#fff',
        shadowColor: '#000',
        shadowOpacity: 0.11,
        shadowRadius: 7,
        elevation: 3,
        zIndex: 5,
    },
    nameRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,marginTop:8,marginBottom:16,paddingHorizontal:18},
    name: {
        flexShrink:1,
        color: '#fff',
        fontFamily: 'ZenDots-Regular',
        fontSize: 26,
        textAlign: 'center',
    },
    divider: {
        width: '100%',
        height: 1,
        backgroundColor: '#2A2347',
        marginVertical: 12,
    },
    groupTitle:{marginTop:14,marginLeft:16,color:'#C8B5CD',fontFamily:'Inter-Bold',fontSize:13},
    menuSection: {
        width: '100%',
        marginTop: 2,
        marginBottom: 6,
        paddingHorizontal: 18,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        paddingLeft: 18,
    },
    menuIcon: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 18,
        backgroundColor: '#BC3AFF20',
    },
    menuLabel: {
        color: '#fff',
        fontSize: 17,
        fontFamily: 'Inter-Medium',
    },
    availability: {color: '#C8C0D2', fontSize: 13, marginTop: 3},
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        marginTop: 18,
        backgroundColor: '#FF4848',
        borderRadius: 24,
        paddingVertical: 9,
        paddingHorizontal: 32,
    },
    logoutText: {
        color: '#fff',
        fontFamily: 'Inter-Bold',
        fontSize: 17,
        marginLeft: 2,
    },
});
