import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors, typography } from '../styles/tokens';

type Props = {
  visible: boolean;
  title?: string;
  onCamera: () => void;
  onGallery: () => void;
  onClose: () => void;
};

export default function UploadModal({ visible, title = 'Upload From', onCamera, onGallery, onClose }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { paddingBottom: 18 + insets.bottom }] }>
          <Text style={styles.title}>{title}</Text>

          <TouchableOpacity style={styles.row} onPress={onCamera}>
            <Icon name="camera-outline" size={20} color={colors.textPrimary} />
            <Text style={styles.rowText}>Camera</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.row, { borderBottomWidth: 0 }]} onPress={onGallery}>
            <Icon name="image-multiple-outline" size={20} color={colors.textPrimary} />
            <Text style={styles.rowText}>Gallery</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onClose} style={{ marginTop: 14, alignItems: 'center', paddingVertical: 6 }}>
            <Text style={{ color: colors.accentPink, fontFamily: typography.fonts.medium, fontSize: 16 }}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: '#181829',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 18,
    minHeight: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 16,
  },
  title: { color: colors.accentPink, fontFamily: typography.fonts.bold, fontSize: 18, textAlign: 'center', marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 0.5, borderColor: 'rgba(255,255,255,0.15)' },
  rowText: { color: colors.textPrimary, fontFamily: typography.fonts.medium, fontSize: 16 },
});
