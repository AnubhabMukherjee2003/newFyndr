import React from 'react';
import { Modal, View, Text, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SelectionModal({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: string[];
  selected: string | null;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={{
          backgroundColor: '#181829',
          borderTopLeftRadius: 22,
          borderTopRightRadius: 22,
          paddingHorizontal: 26,
          paddingTop: 20,
          paddingBottom: Math.max(24, insets.bottom),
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
            marginBottom: 22,
            textTransform: 'capitalize',
          }}>
            {title}
          </Text>
          {options.map(option => (
            <TouchableOpacity
              key={option}
              onPress={() => onSelect(option)}
              style={{
                paddingVertical: 16,
                borderBottomWidth: 0.5,
                borderColor: 'rgba(255,255,255,0.09)',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}>
              <Icon
                name={selected === option ? "check-circle" : "circle-outline"}
                size={20}
                color={selected === option ? "#D542FF" : "#4E4E60"}
                style={{ marginRight: 10 }}
              />
              <Text style={{
                color: "#fff",
                fontFamily: 'Inter-Medium',
                fontSize: 16,
              }}>
                {option}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity onPress={onClose} style={{ marginTop: 18, alignItems: 'center', paddingVertical: 8 }}>
            <Text style={{ color: '#D542FF', fontFamily: 'Inter-Medium', fontSize: 16 }}>Cancel</Text>
          </TouchableOpacity>
        </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
