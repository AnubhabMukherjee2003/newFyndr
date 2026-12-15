import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Alert,
    ActivityIndicator,
    StyleSheet,
    Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchImageLibrary } from 'react-native-image-picker';
import Screen from '../components/Screen';
import AuthHeader from '../components/AuthHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import apiService from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateProfileScreen'>;

function getInitials(name?: string): string {
    if (!name) return '?';
    return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export default function CreateProfileScreen({ navigation, route }: Props) {
    const insets = useSafeAreaInsets();

    const [fullName, setFullName] = useState('');
    const [bio, setBio] = useState('');
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [loading, setLoading] = useState(false);

    // Pre-fill from stored user data (name comes from signup)
    useEffect(() => {
        apiService.getUser().then(u => {
            if (u?.fullName) setFullName(u.fullName);
            if (u?.profilePhotoKey) {
                setPhotoUrl(`https://optimisedtest.s3.ap-south-1.amazonaws.com/${u.profilePhotoKey}`);
            }
        }).catch(() => {});
    }, []);

    const initials = getInitials(fullName || undefined);

    const handlePickPhoto = () => {
        launchImageLibrary({ mediaType: 'photo', quality: 0.8 }, async (res) => {
            if (res.didCancel || !res.assets?.[0]) return;
            const file = res.assets[0];
            if (!file.uri) return;
            setUploadingPhoto(true);
            try {
                const formData = new FormData();
                formData.append('file', { uri: file.uri, type: file.type || 'image/jpeg', name: file.fileName || 'photo.jpg' } as any);
                const result = await apiService.uploadProfilePhoto(formData);
                setPhotoUrl(`https://optimisedtest.s3.ap-south-1.amazonaws.com/${result.key}`);
            } catch (err: any) {
                Alert.alert('Error', err?.message || 'Could not upload photo.');
            } finally {
                setUploadingPhoto(false);
            }
        });
    };

    return (
        <Screen scroll edges={['top']} keyboardOffset={insets.top + 56} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
            <AuthHeader showBack />

            <Text style={styles.title}>Create Your Profile</Text>

            {/* Avatar */}
            <View style={styles.avatarContainer}>
                <TouchableOpacity onPress={handlePickPhoto} activeOpacity={0.85}>
                    {photoUrl ? (
                        <Image source={{ uri: photoUrl }} style={styles.avatarCircle} />
                    ) : (
                        <View style={styles.avatarCircle}>
                            <Text style={styles.avatarInitials}>{initials}</Text>
                        </View>
                    )}
                    <View style={styles.cameraBtn}>
                        {uploadingPhoto
                            ? <ActivityIndicator size={12} color="#fff" />
                            : <Icon name="camera" size={14} color="#fff" />
                        }
                    </View>
                </TouchableOpacity>
            </View>

            {/* Full Name */}
            <Text style={styles.label}>Full Name</Text>
            <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Enter your full name..."
                placeholderTextColor="rgba(255,255,255,0.4)"
                style={styles.input}
            />

            {/* Bio */}
            <Text style={styles.label}>Bio</Text>
            <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder="Tell us about yourself..."
                placeholderTextColor="rgba(255,255,255,0.4)"
                style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
                multiline
                numberOfLines={4}
            />

            {/* Submit */}
            <TouchableOpacity
                style={[styles.submitBtn, loading && { opacity: 0.7 }]}
                activeOpacity={0.92}
                disabled={loading}
                onPress={async () => {
                    if (!fullName.trim()) { Alert.alert('Required', 'Please enter your full name'); return; }
                    setLoading(true);
                    try {
                        await apiService.updateCurrentUser({
                            fullName: fullName.trim(),
                            bio: bio.trim() || undefined,
                        } as any);
                        const updatedUser = await apiService.refreshUser();
                        const role = updatedUser?.role;
                        const screen =
                            role === 'builder' ? 'BuilderProfileScreen'
                            : role === 'joiner' ? 'JoinerProfileScreen'
                            : 'InvestorProfileScreen';
                        navigation.navigate(screen);
                    } catch (err: any) {
                        Alert.alert('Error', err.message || 'Failed to save profile');
                    } finally {
                        setLoading(false);
                    }
                }}
            >
                <LinearGradient
                    colors={['#6A00A3', '#C43CFF']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ paddingVertical: 18, alignItems: 'center', borderRadius: 18 }}
                >
                    {loading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={{ color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold' }}>Continue</Text>
                    )}
                </LinearGradient>
            </TouchableOpacity>

            <View style={{ alignItems: 'center', marginTop: 8 }}>
                <Text style={{ color: '#fff', opacity: 0.7, fontFamily: 'Inter-Regular', fontSize: 13 }}>
                    🔒 Your data is encrypted and never shared.
                </Text>
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    title: {
        color: '#fff',
        fontSize: 28,
        fontFamily: 'ZenDots-Regular',
        textAlign: 'center',
        marginBottom: 24,
    },
    avatarContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    avatarCircle: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: '#6A00A3',
        borderWidth: 3,
        borderColor: '#BC3AFF',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarInitials: {
        color: '#fff',
        fontSize: 32,
        fontFamily: 'Inter-Bold',
    },
    cameraBtn: {
        position: 'absolute',
        bottom: 2,
        right: 2,
        backgroundColor: '#A445FF',
        borderRadius: 12,
        width: 26,
        height: 26,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#130D2E',
    },
    label: {
        color: '#fff',
        fontFamily: 'Inter-Medium',
        fontSize: 15,
        marginBottom: 8,
        marginLeft: 4,
    },
    input: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
        paddingVertical: 16,
        paddingHorizontal: 16,
        color: '#fff',
        fontFamily: 'Inter-Regular',
        fontSize: 16,
        marginBottom: 18,
    },
    submitBtn: {
        borderRadius: 18,
        overflow: 'hidden',
        marginTop: 12,
        marginBottom: 20,
    },
});
