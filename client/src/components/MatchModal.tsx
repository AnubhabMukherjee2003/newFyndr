import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors, typography } from '../styles/tokens';

export default function MatchModal({ visible, name, onClose, onMatches, onChat }: { visible: boolean; name?: string; onClose: () => void; onMatches?: () => void; onChat?:()=>void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Icon name="heart" size={36} color="#DB42F9" />
          <Text style={styles.title}>It's a Match!</Text>
          <Text style={styles.subtitle}>{name ? 'You and ' + name + ' liked each other.' : 'You both liked each other.'}</Text>
          {onChat&&<TouchableOpacity accessibilityRole="button" accessibilityLabel="Chat with your match" style={styles.button} onPress={onChat}><Text style={styles.buttonText}>Chat now</Text></TouchableOpacity>}
          {onMatches && <TouchableOpacity style={styles.button} onPress={onMatches}><Text style={styles.buttonText}>View matches</Text></TouchableOpacity>}
          <TouchableOpacity style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>Keep Swiping</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '80%',
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
  },
  title: {
    marginTop: 8,
    color: colors.textPrimary,
    fontFamily: typography.fonts.bold,
    fontSize: 20,
  },
  subtitle: {
    marginTop: 6,
    color: colors.textSecondary,
    fontFamily: typography.fonts.medium,
    fontSize: 14,
  },
  button: {
    marginTop: 16,
    backgroundColor: '#7B21D8',
    borderRadius: 24,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  buttonText: {
    color: '#fff',
    fontFamily: typography.fonts.bold,
    fontSize: 14,
  },
});
