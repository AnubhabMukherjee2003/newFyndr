import React from 'react';
import { View, TouchableOpacity, StyleSheet, ViewStyle, Image } from 'react-native';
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
          accessibilityLabel="Match logo"
        />
      </View>
      {onBellPress && (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Notifications" onPress={onBellPress} style={styles.bellContainer}>
          <Icon name="bell-outline" size={30} color="#fff" />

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
