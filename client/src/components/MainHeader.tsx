import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ViewStyle, Image } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

interface MainHeaderProps {
  onBellPress?: () => void;
  onBackPress?: () => void;
  showBack?: boolean;
  style?: ViewStyle;
}

export default function MainHeader({
  onBellPress,
  onBackPress,
  showBack = false,
  style,
}: MainHeaderProps) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.leftRow}>
        {showBack && (
          <TouchableOpacity
            onPress={onBackPress}
            accessibilityLabel="Back"
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="chevron-left" size={28} color="#fff" />
          </TouchableOpacity>
        )}
        <Image
          source={require('../assets/images/MATCH - LOGO.png')}
          style={styles.logoImage}
          resizeMode="contain"
          accessibilityLabel="FYNDR logo"
        />
        <View style={styles.proTag}>
          <Icon name="crown" size={17} color="#fff" />
          <Text style={styles.proText}>PRO</Text>
        </View>
      </View>
      {onBellPress && (
        <TouchableOpacity onPress={onBellPress} style={styles.bellContainer}>
          <Icon name="bell-outline" size={30} color="#fff" />
          <View style={styles.bellBadge} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 30,
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 8,
  },
  logoImage: {
    width: 88,
    height: 24,
  },
  proTag: {
    marginLeft: 10,
    backgroundColor: '#773DFF',
    borderRadius: 8,
    paddingVertical: 3,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    // Replace gap with margin if needed for RN version:
    // gap: 4,
  },
  proText: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 13,
    marginLeft: 4, // fallback for gap
  },
  bellContainer: {
    marginLeft: 8,
  },
  bellBadge: {
    position: 'absolute',
    right: 1,
    top: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF495B',
    borderWidth: 2,
    borderColor: '#181232',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
