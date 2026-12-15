import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Image, Dimensions, Alert, Platform } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchCamera, Asset, CameraOptions } from 'react-native-image-picker';
import { check, request, PERMISSIONS, RESULTS, openSettings } from 'react-native-permissions';
import AuthHeader from '../components/AuthHeader';
import Screen from '../components/Screen';
import LinearGradient from 'react-native-linear-gradient';

const STATIC_IMAGE = require('../assets/images/static-face.png');

const { width } = Dimensions.get('window');
const IMAGE_WIDTH = Math.round(width * 0.8);
const IMAGE_HEIGHT = Math.round(IMAGE_WIDTH * 1.4);

export default function RecordIntroVideoScreen({ navigation }: { navigation: any }) {
  const [recordedVideo, setRecordedVideo] = useState<Asset | null>(null);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const showSettingsAlert = (permissionType: string) => {
    Alert.alert(
      `${permissionType} Permission Required`,
      `Please enable ${permissionType.toLowerCase()} access in your device settings to record your introduction video.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Settings',
          onPress: () => openSettings().catch(() => {
            Alert.alert('Error', 'Unable to open settings');
          }),
        },
      ]
    );
  };

  const requestPermissions = async (): Promise<boolean> => {
    try {
      const cameraPermission = Platform.select({
        ios: PERMISSIONS.IOS.CAMERA,
        android: PERMISSIONS.ANDROID.CAMERA,
      });
      const micPermission = Platform.select({
        ios: PERMISSIONS.IOS.MICROPHONE,
        android: PERMISSIONS.ANDROID.RECORD_AUDIO,
      });

      if (!cameraPermission || !micPermission) return false;

      // Check camera permission
      let cameraStatus = await check(cameraPermission);
      if (cameraStatus === RESULTS.DENIED) {
        cameraStatus = await request(cameraPermission);
      }
      if (cameraStatus === RESULTS.BLOCKED || cameraStatus === RESULTS.UNAVAILABLE) {
        showSettingsAlert('Camera');
        return false;
      }
      if (cameraStatus !== RESULTS.GRANTED && cameraStatus !== RESULTS.LIMITED) {
        return false;
      }

      // Check microphone permission
      let micStatus = await check(micPermission);
      if (micStatus === RESULTS.DENIED) {
        micStatus = await request(micPermission);
      }
      if (micStatus === RESULTS.BLOCKED || micStatus === RESULTS.UNAVAILABLE) {
        showSettingsAlert('Microphone');
        return false;
      }
      if (micStatus !== RESULTS.GRANTED && micStatus !== RESULTS.LIMITED) {
        return false;
      }

      return true;
    } catch (err) {
      Alert.alert('Error', 'Could not request permissions');
      return false;
    }
  };

  const recordVideo = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      return;
    }

    const options: CameraOptions = {
      mediaType: 'video',
      videoQuality: 'medium',
      durationLimit: 30,
      cameraType: 'front',
      saveToPhotos: false,
    };

    launchCamera(options, (response) => {
      if (response.didCancel) return;
      if (response.errorCode) {
        Alert.alert('Error', response.errorMessage || 'Failed to record video.');
        return;
      }
      if (response.assets && response.assets[0]) {
        const video = response.assets[0];
        if (video.fileSize && video.fileSize > 50 * 1024 * 1024) {
          Alert.alert('Too Large', 'Video must be under 50MB. Try recording a shorter clip.');
          return;
        }
        setRecordedVideo(video);
      }
    });
  };

  const deleteVideo = () => {
    Alert.alert(
      'Delete Video',
      'Are you sure you want to delete this video and record again?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => setRecordedVideo(null),
        },
      ]
    );
  };

  const saveAndGoBack = () => {
    if (recordedVideo) {
      navigation.navigate('VerifyIdentityScreen', { video: recordedVideo });
    } else {
      Alert.alert('No Video', 'Please record a video first.');
    }
  };

  return (
    <Screen scroll>
      <AuthHeader showBack />

      <Text style={{
        color: '#fff',
        fontSize: 24,
        fontFamily: 'ZenDots-Regular',
        textAlign: 'center',
        paddingHorizontal: 4,
        marginBottom: 3
      }}>
        Record Your Introduction
      </Text>
      <Text style={{
        color: '#fff',
        opacity: 0.72,
        fontSize: 14,
        fontFamily: 'Inter-Regular',
        textAlign: 'center',
        marginBottom: 14,
        paddingHorizontal: 16
      }}>
        Briefly explain what you're building or the role you're looking for, your background, and your level of commitment.
      </Text>

      <View style={{
        alignSelf: 'center',
        width: IMAGE_WIDTH,
        height: IMAGE_HEIGHT,
        borderRadius: 18,
        borderWidth: 3,
        borderColor: recordedVideo ? '#4CAF50' : '#3AB6FF',
        marginTop: 5,
        marginBottom: 12,
        overflow: 'hidden',
        position: 'relative',
        backgroundColor: '#242449'
      }}>
        {recordedVideo ? (
          // Show thumbnail or success state
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1a1a2e' }}>
            {recordedVideo.uri && (
              <Image
                source={{ uri: recordedVideo.uri }}
                style={{ width: '100%', height: '100%', position: 'absolute' }}
                resizeMode="cover"
              />
            )}
            <View style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.3)',
              justifyContent: 'center',
              alignItems: 'center'
            }}>
              <View style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: 'rgba(76, 175, 80, 0.9)',
                justifyContent: 'center',
                alignItems: 'center',
                marginBottom: 12
              }}>
                <Icon name="check" size={48} color="#fff" />
              </View>
              <Text style={{
                color: '#fff',
                fontFamily: 'Inter-Bold',
                fontSize: 18,
                textAlign: 'center'
              }}>
                Video Recorded!
              </Text>
              {recordedVideo.duration && (
                <Text style={{
                  color: 'rgba(255,255,255,0.8)',
                  fontFamily: 'Inter-Regular',
                  fontSize: 14,
                  marginTop: 4
                }}>
                  Duration: {formatDuration(recordedVideo.duration)}
                </Text>
              )}
            </View>
          </View>
        ) : (
          <>
            <Image
              source={STATIC_IMAGE}
              style={{ width: '100%', height: '100%' }}
              resizeMode="cover"
            />
            <View style={{
              position: 'absolute', left: IMAGE_WIDTH / 2 - 1,
              top: 8, bottom: 8, width: 2, borderStyle: 'dotted', borderColor: '#50CFFF',
              borderLeftWidth: 2, opacity: 0.6
            }} />
            <View style={{
              position: 'absolute', top: IMAGE_HEIGHT / 2 - 1,
              left: 8, right: 8, height: 2, borderStyle: 'dotted', borderColor: '#50CFFF',
              borderTopWidth: 2, opacity: 0.6
            }} />
            {[
              { left: 0, top: 0 },
              { right: 0, top: 0 },
              { left: 0, bottom: 0 },
              { right: 0, bottom: 0 }
            ].map((pos, i) => (
              <View key={i} style={{
                position: 'absolute',
                ...pos,
                width: 18,
                height: 18,
                borderColor: '#3AB6FF',
                borderWidth: 3,
                borderRadius: 6,
                borderStyle: 'solid',
                backgroundColor: 'transparent'
              }} />
            ))}
          </>
        )}

        {/* Note overlay */}
        <View style={{
          position: 'absolute',
          left: 0, right: 0,
          bottom: 0,
          backgroundColor: 'rgba(39, 33, 54, 0.88)',
          padding: 10,
          flexDirection: 'row',
          alignItems: 'center',
          borderBottomLeftRadius: 15,
          borderBottomRightRadius: 15,
        }}>
          <Icon name="microphone-message" size={20} color="#FFD477" style={{ marginRight: 7 }} />
          <Text style={{
            color: '#fff',
            fontFamily: 'Inter-Regular',
            fontSize: 12,
            flex: 1,
          }}>
            <Text style={{ fontWeight: 'bold', color: '#FFD477' }}>Note: </Text>
            Look at the camera, speak naturally, and keep it under 30 seconds.
          </Text>
        </View>
      </View>

      {/* Timer/Status */}
      <View style={{ alignItems: 'center', marginBottom: 10 }}>
        <Text style={{
          color: '#fff',
          fontFamily: 'Inter-Bold',
          fontSize: 20,
          letterSpacing: 1
        }}>
          {recordedVideo
            ? `${formatDuration(recordedVideo.duration || 0)} recorded`
            : '00:00 / 00:30'
          }
        </Text>
      </View>

      {/* Controls */}
      <View style={{
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginHorizontal: 54,
        marginTop: 2,
        gap: 40
      }}>
        {/* Record / Re-record */}
        <TouchableOpacity
          activeOpacity={0.78}
          style={{
            width: 68, height: 68, borderRadius: 34,
            backgroundColor: recordedVideo ? '#212855' : '#D542FF',
            justifyContent: 'center', alignItems: 'center',
            borderWidth: 4,
            borderColor: recordedVideo ? '#3AB6FF' : '#fff'
          }}
          onPress={recordVideo}
        >
          <Icon name={recordedVideo ? "refresh" : "video"} size={32} color="#fff" />
        </TouchableOpacity>

        {/* Delete */}
        {recordedVideo && (
          <TouchableOpacity
            activeOpacity={0.8}
            style={{
              width: 52, height: 52, borderRadius: 26,
              backgroundColor: '#212855',
              justifyContent: 'center', alignItems: 'center'
            }}
            onPress={deleteVideo}
          >
            <Icon name="delete" size={28} color="#ff4d4d" />
          </TouchableOpacity>
        )}
      </View>

      {/* Save Button */}
      {recordedVideo && (
        <TouchableOpacity
          style={{
            width: '80%',
            alignSelf: 'center',
            borderRadius: 16,
            overflow: 'hidden',
            marginTop: 24,
            marginBottom: 20
          }}
          activeOpacity={0.93}
          onPress={saveAndGoBack}
        >
          <LinearGradient
            colors={['#4CAF50', '#45a049']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{
              paddingVertical: 16,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center'
            }}
          >
            <Icon name="check" size={20} color="#fff" style={{ marginRight: 8 }} />
            <Text style={{ color: '#fff', fontSize: 18, fontFamily: 'Inter-Bold' }}>
              Use This Video
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      )}

      {!recordedVideo && (
        <View style={{ alignItems: 'center', marginTop: 20, paddingHorizontal: 20 }}>
          <Text style={{
            color: '#fff',
            opacity: 0.6,
            fontFamily: 'Inter-Regular',
            fontSize: 13,
            textAlign: 'center'
          }}>
            Tap the record button to start recording your 30-second introduction video.
          </Text>
        </View>
      )}
    </Screen>
  );
}
