import React from 'react';
import { Text,View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors, typography } from '../styles/tokens';

export default function SearchFilterHeader({
  query,
  onChangeQuery,
  placeholder = 'Search',
  onPressFilter,
  style,
  badgeCount = 0,
}: {
  query: string;
  onChangeQuery: (text: string) => void;
  placeholder?: string;
  onPressFilter: () => void;
  style?: any;
  badgeCount?: number;
}) {
  return (
    <View style={[styles.row, style]}>
      <LinearGradient colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.03)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.searchGradient}>
        <Icon name="magnify" size={20} color="#E4E2EE" style={{ marginLeft: 12, marginRight: 8 }} />
        <TextInput
          value={query}
          onChangeText={onChangeQuery}
          placeholder={placeholder}
          placeholderTextColor="#C2BBF9"
          style={styles.input}
        />
      </LinearGradient>
      <TouchableOpacity onPress={onPressFilter} style={styles.filterRound}>
        <Icon name="tune-variant" size={20} color="#AAA" />
        {badgeCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginHorizontal: 16, marginTop: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center' },
  searchGradient: {
    flex: 1,
    height: 42,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: { flex: 1, color: colors.textPrimary, marginRight: 12, fontSize: 15 },
  filterRound: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginLeft: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.06)'
  },
  badge: {
    position: 'absolute',
    right: -3,
    top: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.accentPurple,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: colors.textPrimary,
    fontSize: 10,
    fontFamily: typography.fonts.bold,
  },
});
