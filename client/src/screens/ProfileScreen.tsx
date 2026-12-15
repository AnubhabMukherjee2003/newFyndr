import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Image, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import MainHeader from '../components/MainHeader';
import Screen from '../components/Screen';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import { gradients } from '../styles/tokens';
import apiService, { User } from '../services/api';
import { RootStackParamList } from '../navigation/types';

function getInitials(name?: string): string {
  if (!name) return '?';
  return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export default function ProfileScreen({ navigation }: { navigation: any }) {
    const nav = useNavigation<NavProp>();
    const [user, setUser] = useState<User | null>(null);
    const [deactivating, setDeactivating] = useState(false);

    useFocusEffect(
        useCallback(() => {
            apiService.refreshUser()
                .then(setUser)
                .catch(() => apiService.getUser().then(setUser).catch(() => {}));
        }, [])
    );

    const initials = getInitials(user?.fullName);

    const handleLogout = async () => {
        Alert.alert('Log Out', 'Are you sure you want to log out?', [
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
            <Screen>
                <MainHeader onBellPress={() => nav.navigate('NotificationsScreen')} />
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
                <Text style={styles.name}>{user?.fullName ?? '—'}</Text>

                <View style={styles.divider} />

                {/* Action List */}
                <View style={styles.menuSection}>
                    <ProfileMenuItem
                        icon="pencil"
                        color="#BC3AFF"
                        label="Complete your Profile"
                        onPress={() => {
                            const screen = user?.role === 'builder' ? 'BuilderProfileScreen'
                                : user?.role === 'joiner' ? 'JoinerProfileScreen'
                                : 'InvestorProfileScreen';
                            nav.navigate(screen);
                        }}
                    />
                    <ProfileMenuItem
                        icon="crown"
                        color="#BC3AFF"
                        label="Subscription History"
                        onPress={() => navigation.navigate('SubscriptionHistoryScreen')}
                    />
                    <ProfileMenuItem
                        icon="cog-outline"
                        color="#BC3AFF"
                        label="Settings"
                        onPress={() => navigation.navigate('PlansScreen')}
                    />

                </View>

                <View style={styles.divider} />

                {/* Danger Zone */}
                <TouchableOpacity
                    style={[styles.deleteBtn, deactivating && { opacity: 0.5 }]}
                    disabled={deactivating}
                    onPress={() => {
                        Alert.alert(
                            'Deactivate Account',
                            'Your account will be deactivated and hidden from others. You can reactivate by contacting support.',
                            [
                                { text: 'Cancel', style: 'cancel' },
                                {
                                    text: 'Deactivate',
                                    style: 'destructive',
                                    onPress: async () => {
                                        setDeactivating(true);
                                        try {
                                            await apiService.deactivateAccount();
                                            await apiService.logout();
                                            nav.reset({ index: 0, routes: [{ name: 'LoginScreen' }] });
                                        } catch {
                                            Alert.alert('Error', 'Could not deactivate account. Try again.');
                                            setDeactivating(false);
                                        }
                                    },
                                },
                            ],
                        );
                    }}
                >
                    {deactivating ? (
                        <ActivityIndicator color="#FF4848" size="small" style={{ marginRight: 6 }} />
                    ) : (
                        <Icon name="account-off-outline" size={22} color="#FF4848" style={{ marginRight: 6 }} />
                    )}
                    <Text style={styles.deleteText}>{deactivating ? 'Deactivating...' : 'Deactivate Account'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                    <Icon name="logout" size={22} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.logoutText}>Log Out</Text>
                </TouchableOpacity>
            </Screen>
    );
}

function ProfileMenuItem({
    icon,
    color,
    label,
    onPress,
}: {
    icon: string;
    color: string;
    label: string;
    onPress?: () => void;
}) {
    return (
        <TouchableOpacity style={styles.menuItem} onPress={onPress}>
            <View style={[styles.menuIcon, { backgroundColor: color + '20' }]}>
                <Icon name={icon} size={22} color={color} />
            </View>
            <Text style={styles.menuLabel}>{label}</Text>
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
    name: {
        color: '#fff',
        fontFamily: 'ZenDots-Regular',
        fontSize: 32,
        marginTop: 8,
        marginBottom: 16,
        textAlign: 'center',
    },
    divider: {
        width: '100%',
        height: 1,
        backgroundColor: '#2A2347',
        marginVertical: 12,
    },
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
    deleteBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        marginTop: 20,
        borderColor: '#FF4848',
        borderWidth: 2,
        borderRadius: 24,
        paddingVertical: 8,
        paddingHorizontal: 22,
    },
    deleteText: {
        color: '#FF4848',
        fontFamily: 'Inter-Bold',
        fontSize: 17,
        marginLeft: 2,
    },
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
