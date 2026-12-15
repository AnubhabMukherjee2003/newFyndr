import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, ActivityIndicator, Alert, Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchImageLibrary } from 'react-native-image-picker';
import Screen from '../components/Screen';
import apiService, { User } from '../services/api';

function getInitials(name?: string): string {
  if (!name) return '?';
  return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export default function EditProfileScreen({ navigation }: { navigation: any }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');

  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    apiService.getUser().then((u: User | null) => {
      if (u) {
        setFullName(u.fullName ?? '');
        setBio((u as any).bio ?? '');
        if (u.profilePhotoKey) {
          setPhotoUrl(`https://optimisedtest.s3.ap-south-1.amazonaws.com/${u.profilePhotoKey}`);
        }
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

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
        await apiService.refreshUser();
        Alert.alert('Success', 'Profile photo updated!');
      } catch (err: any) {
        Alert.alert('Error', err?.message || 'Could not upload photo.');
      } finally {
        setUploadingPhoto(false);
      }
    });
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Missing Info', 'Please enter your full name.');
      return;
    }
    setSaving(true);
    try {
      await apiService.updateCurrentUser({
        fullName: fullName.trim(),
        bio: bio.trim() || undefined,
      } as any);
      await apiService.refreshUser();
      Alert.alert('Profile Updated', 'Your profile has been updated.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.error?.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen edges={['top']}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#A445FF" />
        </View>
      </Screen>
    );
  }

  const initials = getInitials(fullName || undefined);

  return (
    <Screen edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={{ top: 10, left: 10, right: 10, bottom: 10 }}>
          <Icon name="chevron-left" size={28} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.title}>Edit Profile</Text>

        {/* Profile Photo / Initials Avatar */}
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

        {/* Form */}
        <View style={styles.form}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Full Name"
            placeholderTextColor="#9B93B6"
          />

          <Text style={styles.label}>Bio</Text>
          <TextInput
            style={[styles.input, {height: 100, textAlignVertical: 'top'}]}
            value={bio}
            onChangeText={setBio}
            placeholder="Tell us about yourself..."
            placeholderTextColor="#9B93B6"
            multiline
            numberOfLines={4}
          />
        </View>

        {/* Save Button */}
        <TouchableOpacity style={styles.saveBtn} activeOpacity={0.9} onPress={handleSave} disabled={saving}>
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.saveBtnText}>Save Changes</Text>
          }
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 32,
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 40,
  },
  backBtn: {
    position: 'absolute',
    top: 28,
    left: 12,
    zIndex: 2,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  title: {
    marginTop: 8,
    marginBottom: 12,
    color: '#fff',
    fontSize: 26,
    fontFamily: 'ZenDots-Regular',
    textAlign: 'center',
    letterSpacing: 0.6,
  },
  avatarContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    marginTop: 4,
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
  form: {
    width: '100%',
    marginTop: 4,
    marginBottom: 16,
  },
  label: {
    color: '#fff',
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    marginBottom: 8,
    marginLeft: 4,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#28234A',
    paddingVertical: 14,
    paddingHorizontal: 14,
    color: '#fff',
    fontFamily: 'Inter-Regular',
    fontSize: 16,
    marginBottom: 18,
  },
  dropdownInput: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#28234A',
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  dropdownText: {
    color: '#fff',
    fontFamily: 'Inter-Regular',
    fontSize: 16,
  },
  dropdownPlaceholder: {
    color: '#9B93B6',
    fontFamily: 'Inter-Regular',
    fontSize: 16,
  },
  saveBtn: {
    width: '96%',
    alignSelf: 'center',
    borderRadius: 16,
    marginTop: 10,
    marginBottom: 12,
    backgroundColor: '#A445FF',
    paddingVertical: 16,
    alignItems: 'center',
    elevation: 2,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'Inter-Bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#1A1A2E',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 36,
    maxHeight: '60%',
  },
  modalTitle: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 17,
    marginBottom: 14,
    textAlign: 'center',
  },
  modalOption: {
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalOptionText: {
    color: 'rgba(255,255,255,0.85)',
    fontFamily: 'Inter-Regular',
    fontSize: 16,
  },
});
