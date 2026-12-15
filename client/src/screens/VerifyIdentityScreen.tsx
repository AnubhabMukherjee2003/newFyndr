import React, { useRef, useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Linking, Modal, Alert, Platform, PermissionsAndroid, TextInput, ActivityIndicator } from 'react-native';
import Screen from '../components/Screen';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchCamera, launchImageLibrary, Asset, ImagePickerResponse } from 'react-native-image-picker';
import axios from 'axios';
import Background from '../components/Background';
import AuthHeader from '../components/AuthHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import InAppBrowser from 'react-native-inappbrowser-reborn';
import UploadModal from '../components/UploadModal';
import apiService from '../services/api';

export default function VerifyIdentityScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const [seriousModalVisible, setSeriousModalVisible] = useState(false);
  const [seriousness, setSeriousness] = useState<string | null>(null);

  const seriousOptions = [
    'Just exploring',           // 1
    'Open to connections',       // 2
    'Looking for something serious', // 3
    'Ready to commit',           // 4
  ];

  const SERIOUSNESS_MAP: Record<string, number> = {
    'Just exploring': 1,
    'Open to connections': 2,
    'Looking for something serious': 3,
    'Ready to commit': 4,
  };

  const openSeriousModal = () => setSeriousModalVisible(true);
  const closeSeriousModal = () => setSeriousModalVisible(false);

  const selectSeriousness = (option: string) => {
    setSeriousness(option);
    closeSeriousModal();
  };

  const [govtId, setGovtId] = useState<Asset | null>(null);
  const [introVideo, setIntroVideo] = useState<Asset | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [govIdUploaded, setGovIdUploaded] = useState<{key: string; name: string} | null>(null);
  const [videoUploaded, setVideoUploaded] = useState<{key: string; name: string} | null>(null);
  const [saving, setSaving] = useState(false);

  // Watch for video from RecordIntroVideoScreen — upload it to S3
  useEffect(() => {
    if (route.params?.video) {
      const vid: Asset = route.params.video;
      setIntroVideo(vid);
      uploadIntroVideo(vid);
    }
  }, [route.params?.video]);

  const uploadIntroVideo = async (file: Asset) => {
    if (!file.uri) return;
    if (file.fileSize && file.fileSize > 50 * 1024 * 1024) {
      Alert.alert('Too Large', 'Video must be under 50MB. Try recording a shorter clip.');
      setIntroVideo(null);
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: file.uri,
        type: file.type || 'video/mp4',
        name: file.fileName || 'intro-video.mp4',
      } as any);
      const token = await apiService.getToken();
      const res = await axios.post(
        `${apiService.baseUrl}/user-trust-board/upload/intro-video`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}`,
          },
          timeout: 120000,
        },
      );
      setVideoUploaded({key: res.data.key, name: res.data.name});
    } catch (err: any) {
      Alert.alert('Upload Failed', err?.response?.data?.error?.message || 'Could not upload video.');
      setIntroVideo(null);
    } finally {
      setUploading(false);
    }
  };

  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [linkedinModalVisible, setLinkedinModalVisible] = useState(false);
  const [tempLinkedinUrl, setTempLinkedinUrl] = useState('');

  const pickGovtId = async () => {
    setUploadModalVisible(true);
  };

  async function requestCameraPermission() {
    if (Platform.OS !== 'android') return true;
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
        {
          title: "Camera Permission",
          message: "App needs access to your camera to take photos.",
          buttonNeutral: "Ask Me Later",
          buttonNegative: "Cancel",
          buttonPositive: "OK"
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      Alert.alert('Error', 'Could not request camera permission');
      return false;
    }
  }

  const openCamera = async () => {
    setUploadModalVisible(false);
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) {
      Alert.alert('Permission Denied', 'Camera access is required to take a photo.');
      return;
    }
    launchCamera(
      {
        mediaType: 'photo',
        quality: 0.8,
        saveToPhotos: false,
      },
      (res: ImagePickerResponse) => {
        if (res.didCancel) return;
        if (res.errorCode) {
          Alert.alert('Error', res.errorMessage || 'Failed to open camera.');
          return;
        }
        if (res.assets && res.assets[0]) {
          handleFile(res.assets[0]);
        } else {
          Alert.alert('Error', 'No image selected.');
        }
      }
    );
  };

  const openGallery = () => {
    setUploadModalVisible(false);
    launchImageLibrary(
      {
        mediaType: 'photo',
        quality: 0.8,
      },
      (res: ImagePickerResponse) => {
        if (res.didCancel) return;
        if (res.errorCode) {
          Alert.alert('Error', res.errorMessage || 'Failed to open gallery.');
          return;
        }
        if (res.assets && res.assets[0]) {
          handleFile(res.assets[0]);
        } else {
          Alert.alert('Error', 'No image selected.');
        }
      }
    );
  };

  const handleFile = async (file: Asset) => {
    if (file.fileSize && file.fileSize > 5 * 1024 * 1024) {
      Alert.alert('Too Large', 'Please select a file smaller than 5MB.');
      return;
    }
    setGovtId(file);
    await uploadGovId(file);
  };

  const uploadGovId = async (file: Asset) => {
    if (!file.uri) return;
    setUploading(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: file.uri,
        type: file.type || 'image/jpeg',
        name: file.fileName || 'gov-id.jpg',
      } as any);
      const token = await apiService.getToken();
      const res = await axios.post(
        `${apiService.baseUrl}/user-trust-board/upload/gov-id`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}`,
          },
          onUploadProgress: (p) =>
            setUploadProgress(Math.round((p.loaded * 100) / (p.total || 1))),
        },
      );
      setGovIdUploaded({key: res.data.key, name: res.data.name});
    } catch (err: any) {
      Alert.alert('Upload Failed', err?.response?.data?.error?.message || 'Could not upload ID.');
      setGovtId(null);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const openLinkedinModal = () => {
    setTempLinkedinUrl(linkedinUrl);
    setLinkedinModalVisible(true);
  };

  const closeLinkedinModal = () => {
    setLinkedinModalVisible(false);
    setTempLinkedinUrl('');
  };

  const validateLinkedinUrl = (url: string) => {
    const linkedinPattern = /^(https?:\/\/)?(www\.)?linkedin\.com\/(in|pub|profile)\/[\w-]+\/?$/i;
    return linkedinPattern.test(url) || url.toLowerCase().includes('linkedin.com/in/');
  };

  const saveLinkedinUrl = () => {
    const trimmedUrl = tempLinkedinUrl.trim();
    if (!trimmedUrl) {
      Alert.alert('Error', 'Please enter your LinkedIn profile URL');
      return;
    }
    if (!validateLinkedinUrl(trimmedUrl)) {
      Alert.alert('Invalid URL', 'Please enter a valid LinkedIn profile URL (e.g., linkedin.com/in/yourname)');
      return;
    }
    setLinkedinUrl(trimmedUrl);
    closeLinkedinModal();
  };

  const openLinkedinProfile = async () => {
    if (linkedinUrl) {
      const url = linkedinUrl.startsWith('http') ? linkedinUrl : `https://${linkedinUrl}`;
      try {
        if (await InAppBrowser.isAvailable()) {
          await InAppBrowser.open(url, {
            dismissButtonStyle: 'close',
            preferredBarTintColor: '#181829',
            preferredControlTintColor: '#D542FF',
            showTitle: true,
            modalEnabled: true,
            animated: true,
          });
        } else {
          Linking.openURL(url);
        }
      } catch {
        Linking.openURL(url);
      }
    }
  };

  // No file/video logic here. Just navigate.
  const recordVideo = () => navigation.navigate('RecordIntroVideoScreen');

  const label = { color: '#fff', fontFamily: 'Inter-Medium', marginBottom: 8 };

  return (
    <Screen scroll keyboardOffset={insets.top + 56}>
        <AuthHeader showBack />

        <View style={{ marginTop: 10, paddingHorizontal: 18 }}>
          <Text style={{ color: '#fff', fontSize: 26, fontFamily: 'ZenDots-Regular', marginBottom: 8, textAlign: 'center' }}>
            Verify Your Identity
          </Text>
          <Text style={{ color: '#fff', opacity: 0.75, fontFamily: 'Inter-Regular', marginBottom: 24, textAlign: 'center' }}>
            This Keeps The Platform Serious And Scam-Free.
          </Text>

          {/* Upload Govt ID */}
          <Text style={label}>Upload any Govt. ID</Text>
          <UploadBox placeholder="Upload" icon="upload-outline" onPress={pickGovtId} />
                    <UploadModal
                      visible={uploadModalVisible}
                      onClose={() => setUploadModalVisible(false)}
                      onCamera={openCamera}
                      onGallery={openGallery}
                    />
          {uploadProgress > 0 && uploadProgress < 100 && (
            <View style={{ height: 6, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 10, marginBottom: 14 }}>
              <View style={{ width: `${uploadProgress}%`, height: 6, backgroundColor: '#D542FF', borderRadius: 10 }} />
            </View>
          )}
          {govtId && <UploadedFile name={govtId.fileName || 'file'} onRemove={() => setGovtId(null)} />}

          {/* LinkedIn */}
          <Text style={label}>Connect LinkedIn</Text>
          {linkedinUrl ? (
            <View style={{
              borderWidth: 1,
              borderColor: '#0A66C2',
              backgroundColor: 'rgba(10, 102, 194, 0.1)',
              borderRadius: 14,
              paddingVertical: 12,
              paddingHorizontal: 14,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
            }}>
              <TouchableOpacity onPress={openLinkedinProfile} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="linkedin" size={20} color="#0A66C2" style={{ marginRight: 10 }} />
                <Text style={{ color: '#fff', fontFamily: 'Inter-Medium', flex: 1 }} numberOfLines={1}>
                  {linkedinUrl.replace(/^https?:\/\/(www\.)?/, '')}
                </Text>
                <Icon name="check-circle" size={18} color="#4CAF50" style={{ marginLeft: 8 }} />
              </TouchableOpacity>
              <TouchableOpacity onPress={openLinkedinModal} style={{ marginLeft: 10 }}>
                <Icon name="pencil" size={16} color="#A99ED5" />
              </TouchableOpacity>
            </View>
          ) : (
            <UploadBox placeholder="Enter your LinkedIn profile URL" icon="linkedin" onPress={openLinkedinModal} />
          )}

          {/* Video */}
          <Text style={label}>Introduce yourself (30 seconds)</Text>
          {introVideo ? (
            <View style={{
              borderWidth: 1,
              borderColor: '#4CAF50',
              backgroundColor: 'rgba(76, 175, 80, 0.1)',
              borderRadius: 14,
              paddingVertical: 12,
              paddingHorizontal: 14,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
            }}>
              <TouchableOpacity onPress={recordVideo} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="video-check" size={20} color="#4CAF50" style={{ marginRight: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#fff', fontFamily: 'Inter-Medium' }} numberOfLines={1}>
                    Introduction Video
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.6)', fontFamily: 'Inter-Regular', fontSize: 12, marginTop: 2 }}>
                    {introVideo.duration ? `${Math.round(introVideo.duration)}s` : 'Recorded'} - Tap to re-record
                  </Text>
                </View>
                <Icon name="check-circle" size={18} color="#4CAF50" style={{ marginLeft: 8 }} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setIntroVideo(null); setVideoUploaded(null); }} style={{ marginLeft: 10 }}>
                <Icon name="close" size={16} color="#ff4d4d" />
              </TouchableOpacity>
            </View>
          ) : (
            <UploadBox placeholder="Click to record a video" icon="video-outline" onPress={recordVideo} />
          )}
          {/* Seriousness */}
          <Text style={label}>How serious are you?</Text>
          <UploadBox
            placeholder={seriousness || "Select options"}
            icon="chevron-down"
            onPress={openSeriousModal}
          />

          <Modal
            transparent
            visible={seriousModalVisible}
            animationType="slide"
            onRequestClose={closeSeriousModal}
          >
            <View style={{
              flex: 1,
              justifyContent: 'flex-end',
              backgroundColor: 'rgba(0,0,0,0.45)'
            }}>
              <View style={{
                backgroundColor: '#181829',
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                paddingHorizontal: 26,
                paddingTop: 20,
                paddingBottom: 34,
                minHeight: 270,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: -4 },
                shadowOpacity: 0.4,
                shadowRadius: 18,
                elevation: 16,
              }}>
                <Text style={{
                  color: '#D542FF',
                  fontFamily: 'Inter-Bold',
                  fontSize: 18,
                  textAlign: 'center',
                  marginBottom: 22
                }}>
                  How serious are you?
                </Text>
                {seriousOptions.map(opt => (
                  <TouchableOpacity
                    key={opt}
                    style={{
                      paddingVertical: 16,
                      borderBottomWidth: 0.5,
                      borderColor: 'rgba(255,255,255,0.09)',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                    }}
                    onPress={() => selectSeriousness(opt)}
                  >
                    <Icon
                      name={seriousness === opt ? "check-circle" : "circle-outline"}
                      size={20}
                      color={seriousness === opt ? "#D542FF" : "#4E4E60"}
                      style={{ marginRight: 10 }}
                    />
                    <Text style={{
                      color: "#fff",
                      fontFamily: 'Inter-Medium',
                      fontSize: 16,
                    }}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={closeSeriousModal}
                  style={{
                    marginTop: 18,
                    alignItems: 'center',
                    paddingVertical: 8,
                  }}
                >
                  <Text style={{
                    color: '#D542FF',
                    fontFamily: 'Inter-Medium',
                    fontSize: 16,
                  }}>
                    Cancel
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

          {/* LinkedIn URL Modal */}
          <Modal
            transparent
            visible={linkedinModalVisible}
            animationType="slide"
            onRequestClose={closeLinkedinModal}
          >
            <View style={{
              flex: 1,
              justifyContent: 'flex-end',
              backgroundColor: 'rgba(0,0,0,0.45)'
            }}>
              <View style={{
                backgroundColor: '#181829',
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                paddingHorizontal: 26,
                paddingTop: 20,
                paddingBottom: 34,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: -4 },
                shadowOpacity: 0.4,
                shadowRadius: 18,
                elevation: 16,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
                  <Icon name="linkedin" size={24} color="#0A66C2" style={{ marginRight: 8 }} />
                  <Text style={{
                    color: '#D542FF',
                    fontFamily: 'Inter-Bold',
                    fontSize: 18,
                  }}>
                    Connect LinkedIn
                  </Text>
                </View>
                <Text style={{
                  color: 'rgba(255,255,255,0.7)',
                  fontFamily: 'Inter-Regular',
                  fontSize: 14,
                  textAlign: 'center',
                  marginBottom: 16,
                }}>
                  Enter your LinkedIn profile URL to verify your professional identity
                </Text>
                <TextInput
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.05)',
                    borderRadius: 13,
                    borderWidth: 1,
                    borderColor: '#28234A',
                    paddingVertical: 14,
                    paddingHorizontal: 14,
                    color: '#fff',
                    fontFamily: 'Inter-Regular',
                    fontSize: 15,
                    marginBottom: 16,
                  }}
                  placeholder="https://linkedin.com/in/yourprofile"
                  placeholderTextColor="#A99ED5"
                  value={tempLinkedinUrl}
                  onChangeText={setTempLinkedinUrl}
                  keyboardType="url"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <TouchableOpacity
                  onPress={saveLinkedinUrl}
                  style={{
                    backgroundColor: '#0A66C2',
                    borderRadius: 14,
                    paddingVertical: 14,
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <Text style={{
                    color: '#fff',
                    fontFamily: 'Inter-Bold',
                    fontSize: 16,
                  }}>
                    Save
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={closeLinkedinModal}
                  style={{
                    alignItems: 'center',
                    paddingVertical: 8,
                  }}
                >
                  <Text style={{
                    color: '#D542FF',
                    fontFamily: 'Inter-Medium',
                    fontSize: 16,
                  }}>
                    Cancel
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>

        </View>

        {/* CTA */}
        <TouchableOpacity
          style={{
            width: '80%',
            alignSelf: 'center',
            borderRadius: 16,
            overflow: 'hidden',
            marginBottom: 20,
            marginTop: 30,
            opacity: saving || uploading ? 0.7 : 1,
          }}
          activeOpacity={0.93}
          disabled={saving || uploading}
          onPress={async () => {
            setSaving(true);
            try {
              const patch: Record<string, any> = {
                linkedinUrl: linkedinUrl || undefined,
                linkedinName: linkedinUrl || undefined,
              };
              if (seriousness) patch.seriousScale = SERIOUSNESS_MAP[seriousness];
              if (govIdUploaded) {
                patch.govIdFilekey = govIdUploaded.key;
                patch.govIdFilename = govIdUploaded.name;
              }
              if (videoUploaded) {
                patch.introVidKey = videoUploaded.key;
                patch.introVidName = videoUploaded.name;
              }
              await apiService.request('/user-trust-board/me', {
                method: 'PATCH',
                body: JSON.stringify(patch),
              });
            } catch (err: any) {
              console.warn('[VerifyIdentity] trust-board save:', err.message);
            } finally {
              setSaving(false);
            }
            navigation.reset({ index: 0, routes: [{ name: 'MainTabNavigator' }] });
          }}
        >
          <LinearGradient
            colors={['#6A00A3', '#C43CFF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ paddingVertical: 18, alignItems: 'center' }}>
            {saving || uploading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold' }}>Next</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>


        <View style={{ alignItems: 'center', marginBottom: 10 }}>
          <Text style={{ color: '#fff', opacity: 0.7, fontFamily: 'Inter-Regular', fontSize: 13 }}>
            🔒 Your data is encrypted and never shared.
          </Text>
        </View>
    </Screen>
  );
}

/* ----------------- Reusable Components ----------------- */
function UploadBox({ placeholder, icon, onPress }: { placeholder: string; icon: string; onPress?: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={{
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 14,
        paddingVertical: 16,
        paddingHorizontal: 14,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
      }}
    >
      <Text style={{ color: 'rgba(255,255,255,0.5)', fontFamily: 'Inter-Regular' }}>{placeholder}</Text>
      <Icon name={icon} size={18} color="#fff" />
    </TouchableOpacity>
  );
}

function UploadedFile({ name, onRemove }: { name: string; onRemove?: () => void }) {
  return (
    <View
      style={{
        backgroundColor: '#0E2A2F',
        borderRadius: 14,
        paddingVertical: 12,
        paddingHorizontal: 14,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
      }}
    >
      <Text style={{ color: '#fff', fontFamily: 'Inter-Medium' }}>{name}</Text>
      <TouchableOpacity onPress={onRemove}>
        <Icon name="close" size={16} color="red" />
      </TouchableOpacity>
    </View>
  );
}
