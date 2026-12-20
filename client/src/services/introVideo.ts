import {PermissionsAndroid, Platform} from 'react-native';
import {launchCamera, launchImageLibrary, type Asset} from 'react-native-image-picker';
import api from './api';
import {browseCache} from './browseCache';

export async function pickIntroVideo(record: boolean): Promise<Asset | undefined> {
  if (record && Platform.OS === 'android') {
    const permissions = [PermissionsAndroid.PERMISSIONS.CAMERA, PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
    const granted = await PermissionsAndroid.requestMultiple(permissions);
    if (permissions.some(permission => granted[permission] !== 'granted')) {
      throw Error('Allow camera and microphone access to record your intro.');
    }
  }
  const options = {mediaType:'video', videoQuality:'medium', cameraType:'front', durationLimit:30} as const;
  const result = record ? await launchCamera(options) : await launchImageLibrary(options);
  if (result.didCancel) return;
  const asset = result.assets?.[0];
  if (!asset?.uri) throw Error(result.errorMessage || 'Could not open the video.');
  if (asset.fileSize && asset.fileSize > 16 * 1024 * 1024) throw Error('Choose a video under 16 MB.');
  return asset;
}

export type SavedIntroVideo={id:string;filename:string;uri:string};

export async function getSavedIntroVideo(personId='me'):Promise<SavedIntroVideo|null> {
  const profile=await api.request<{assets:{id:string;slot:string;filename:string;path:string}[]}>('/api/media/profile/'+encodeURIComponent(personId));
  const intro=profile.assets.find(asset=>asset.slot==='intro');
  if(!intro)return null;
  if(!intro.path.startsWith('/api/media/asset/'))throw Error('The introduction video link is unavailable.');
  return {id:intro.id,filename:intro.filename,uri:api.baseUrl+intro.path};
}

export async function saveIntroVideo(asset: Asset) {
  if (!asset.uri) throw Error('Choose a video first.');
  const body = new FormData();
  body.append('file', {uri:asset.uri, name:asset.fileName || 'intro.mp4', type:asset.type || 'video/mp4'} as never);
  await api.request('/api/media/me/intro', {method:'PUT', body});
  browseCache.invalidate('trust/me');
}
