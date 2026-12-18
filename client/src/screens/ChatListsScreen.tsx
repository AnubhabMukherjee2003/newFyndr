import React from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import CommunityList from '../components/CommunityList';

export default function ChatListsScreen({navigation, route}: NativeStackScreenProps<RootStackParamList, 'ChatListsScreen'>) {
  return <CommunityList navigation={navigation} view={route.params?.view ?? 'chats'}/>;
}
