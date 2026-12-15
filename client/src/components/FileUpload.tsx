import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

export function UploadBox({
  placeholder,
  onPress,
}: {
  placeholder: string;
  onPress: () => void;
}) {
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
      <Text style={{ color: 'rgba(255,255,255,0.5)', fontFamily: 'Inter-Regular' }}>
        {placeholder}
      </Text>
      <Icon name="upload-outline" size={18} color="#fff" />
    </TouchableOpacity>
  );
}

export function UploadedFile({
  name,
  onRemove,
}: {
  name: string;
  onRemove: () => void;
}) {
  return (
    <View
      style={{
        backgroundColor: '#11182B',
        borderRadius: 12,
        paddingVertical: 8,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
        alignSelf: 'flex-start',
      }}
    >
      <Text
        style={{
          color: '#fff',
          fontFamily: 'Inter-Medium',
          fontSize: 14,
          marginRight: 8,
        }}
      >
        {name}
      </Text>
      <TouchableOpacity onPress={onRemove}>
        <Icon name="close" size={16} color="#FF3B3B" />
      </TouchableOpacity>
    </View>
  );
}
