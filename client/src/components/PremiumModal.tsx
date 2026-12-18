import React from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, TouchableOpacity, Image } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors, typography } from '../styles/tokens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function PremiumModal({ visible, onClose, onUnlock, onBack }: { visible: boolean; onClose: () => void; onUnlock: () => void; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onBack ?? onClose}>
      <View style={[
        styles.overlay,
        {
          paddingTop: Math.max(insets.top, 12),
          paddingBottom: Math.max(insets.bottom, 12),
          paddingHorizontal: 12,
        },
      ]}>
        {/* Simple dim overlay to avoid native blur dependency */}
        <ScrollView style={{width:'100%'}} contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close preview" onPress={onClose} style={styles.close}>
            <Icon name="close" size={22} color="white"/>
          </TouchableOpacity>
          <Image
            source={require('../assets/images/crown.png')}
            style={styles.crownImage}
            accessibilityLabel="Premium Crown"
          />
          <Text style={styles.title}>Become a member</Text>
          <View style={styles.list}>
            <Feature text="Unlimited Swipes" />
            <Feature text="Ad-Free Experience" />
            <Feature text="Profile Boost (Monthly)" />
            <Feature text="Enjoy more features" />
          </View>
          <TouchableOpacity style={styles.button} onPress={onUnlock} accessibilityRole="button" accessibilityLabel="View membership plans">
            <Icon name="lock" size={18} color="#fff" />
            <Text style={styles.buttonText}>View plans</Text>
          </TouchableOpacity>
        </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Feature({ text }: { text: string }) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.checkWrap}><Icon name="check" size={16} color="#B993FF" /></View>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll:{flexGrow:1,alignItems:'center',justifyContent:'center'},
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16,9,31,0.90)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '90%',
    backgroundColor: 'transparent',
    borderRadius: 18,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  close:{alignSelf:'flex-end',minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
  crownImage: {
    width: 66,
    height: 66,
    resizeMode: 'contain',
  },
  title: {
    marginTop: 8,
    color: colors.textPrimary,
    fontFamily: 'ZenDots-Regular',
    fontSize: 20,
  },
  list: {
    marginTop: 12,
    alignSelf: 'center',
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  checkWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#ffffff10',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  featureText: {
    color: colors.textPrimary,
    fontFamily: typography.fonts.medium,
    fontSize: 14,
  },
  button: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7B21D8',
    borderRadius: 24,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  buttonText: {
    color: '#fff',
    fontFamily: typography.fonts.bold,
    fontSize: 14,
    marginLeft: 6,
  },
});
