import { createNavigationContainerRef } from '@react-navigation/native';
import { RootStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export function goBackGlobal() {
  if (navigationRef.canGoBack()) {
    navigationRef.goBack();
  }
}
