import AsyncStorage from '@react-native-async-storage/async-storage';
import {NativeModules, PermissionsAndroid, Platform} from 'react-native';

type Registration = {owner: string | null; token: string | null};
interface PushBridge {
  getToken(): Promise<string | null>;
  getRegistration(): Promise<Registration>;
  setRegistration(owner: string, token: string): Promise<void>;
  clearRegistration(): Promise<string | null>;
  consumeOpen(): Promise<boolean>;
}

export function pushBridge(): PushBridge | undefined {
  return Platform.OS === 'android' ? NativeModules.MatchPush : undefined;
}

const permissionKey = '@match_push_permission_asked';

export async function requestPushPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (Number(Platform.Version) < 33) return true;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission)) return true;
  if (await AsyncStorage.getItem(permissionKey)) return false;
  await AsyncStorage.setItem(permissionKey, '1');
  return await PermissionsAndroid.request(permission) === PermissionsAndroid.RESULTS.GRANTED;
}

export async function clearPushRegistration(): Promise<string | null> {
  try {
    return await pushBridge()?.clearRegistration() ?? null;
  } catch {
    return null;
  }
}
