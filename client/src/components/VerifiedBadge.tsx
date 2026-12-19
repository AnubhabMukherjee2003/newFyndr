import React from 'react';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

export const verifiedColor = '#80E1B5';

export default function VerifiedBadge({size = 18}: {size?: number}) {
  return <Icon name="check-decagram" size={size} color={verifiedColor}
    accessibilityLabel="Identity verified" accessibilityRole="image"/>;
}
