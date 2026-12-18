import React from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import CommunityList from '../components/CommunityList';

export default function NotificationsScreen({navigation}: NativeStackScreenProps<RootStackParamList, 'NotificationsScreen'>) {
  return <CommunityList navigation={navigation} view="notices"/>;
}
