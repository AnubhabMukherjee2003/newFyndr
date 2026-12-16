import React, {useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type {FeedItem} from '../services/matching';
import {getInitials, roleAccent} from '../styles/discoverCard';
import {colors, typography} from '../styles/tokens';

type Props = {
  item: FeedItem;
  disabled: boolean;
  onOpen: () => void;
  onLike: () => void;
  onPass: () => void;
};

export default function DiscoverCard({item, disabled, onOpen, onLike, onPass}: Props) {
  const {candidate, score} = item;
  const name = candidate.name;
  const role = candidate.role?.roleName || 'Member';
  const accent = roleAccent(role);
  const photo = candidate.profilePhotoUrl;
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const city = candidate.profileData?.city ?? candidate.profileData?.City;

  return <View style={[styles.card, {borderColor: accent}]}>
    <Pressable accessibilityRole="button" accessibilityLabel={'View profile: ' + name + ', ' + role + ', ' + (score == null ? 'No match score yet' : Math.round(score * 100) + '% match')}
      onPress={onOpen} style={[styles.portrait, {backgroundColor: accent + '2E'}]}>
      <View style={[styles.initials, {borderColor: accent}]}><Text style={[styles.initialsText, {color: accent}]}>{getInitials(name)}</Text></View>
      {photo && photo !== failedPhoto && (
        <Image source={{uri: photo}} style={StyleSheet.absoluteFill} resizeMode="cover" resizeMethod="resize" onError={() => setFailedPhoto(photo)}/>
      )}
      <LinearGradient pointerEvents="none" colors={['transparent', 'rgba(24,18,50,0.94)']}
        start={{x: 0, y: 0.45}} end={{x: 0, y: 1}} style={StyleSheet.absoluteFill}/>
      <View style={[styles.badge, {borderColor: accent}]}>
        <Text style={[styles.role, {color: accent}]} numberOfLines={1}>{role}</Text>
      </View>
      <View style={styles.caption}>
        <Text style={[styles.score, {color: score == null ? colors.textSecondary : accent}]}>
          {score == null ? 'No match score yet' : Math.round(score * 100) + '% match'}
        </Text>
        <Text style={styles.name} numberOfLines={2}>{name}</Text>
        {typeof city === 'string' && city.trim() !== '' && <Text style={styles.city} numberOfLines={1}>{city}</Text>}
      </View>
    </Pressable>
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Pass on ' + name} disabled={disabled} onPress={onPass}
        style={({pressed}) => [styles.action, pressed && styles.pressed]}>
        <Icon name="close" size={17} color="#FF839A"/><Text style={styles.actionLabel}>Pass</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={'Like ' + name} disabled={disabled} onPress={onLike}
        style={({pressed}) => [styles.action, pressed && styles.pressed]}>
        <Icon name="heart" size={17} color={accent}/><Text style={styles.actionLabel}>Like</Text>
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  card: {width: '48%', overflow: 'hidden', borderRadius: 18, borderWidth: 1.5, backgroundColor: colors.card},
  portrait: {width: '100%', aspectRatio: 1 / 1.4, minHeight: 175, alignItems: 'center', justifyContent: 'center'},
  initials: {width: 72, height: 72, borderRadius: 36, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center'},
  initialsText: {fontFamily: typography.fonts.bold, fontSize: 26},
  badge: {position: 'absolute', top: 10, left: 8, maxWidth: '92%', paddingHorizontal: 9, paddingVertical: 4,
    borderRadius: 12, borderWidth: 1, backgroundColor: colors.background},
  role: {fontFamily: typography.fonts.bold, fontSize: 11},
  caption: {position: 'absolute', left: 10, right: 10, bottom: 10},
  name: {color: colors.textPrimary, fontSize: typography.sizes.name, fontFamily: typography.fonts.bold},
  city: {color: colors.textSecondary, fontSize: 12, fontFamily: typography.fonts.regular},
  score: {fontSize: 12, fontFamily: typography.fonts.bold, marginBottom: 3},
  actions: {flexDirection: 'row', backgroundColor: colors.background},
  action: {flex: 1, minHeight: 46, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center'},
  actionLabel: {fontFamily: typography.fonts.medium, fontSize: 13, color: colors.textPrimary},
  pressed: {backgroundColor: colors.cardBorder},
});
