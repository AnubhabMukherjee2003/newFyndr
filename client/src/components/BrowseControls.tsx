import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { getInitials } from '../styles/discoverCard';
import { colors, typography } from '../styles/tokens';
import VerifiedBadge from './VerifiedBadge';

type ButtonProps = {
  icon: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  emphasized?: boolean;
  caption?: string;
};
export function ToolButton({
  icon,
  label,
  onPress,
  disabled,
  active,
  emphasized,
  caption,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.tool,
        caption && s.withText,
        (active || emphasized) && s.active,
        pressed && s.pressed,
        disabled && s.disabled,
      ]}
    >
      <Icon
        name={icon}
        size={21}
        color={active ? '#F2DCFF' : colors.textSecondary}
      />
      {!!caption && <Text style={s.caption}>{caption}</Text>}
    </Pressable>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  inputRef,
}: {
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  inputRef?: React.Ref<TextInput>;
}) {
  return (
    <View style={s.search}>
      <Icon name="magnify" size={21} color={colors.textSecondary} />
      <TextInput
        ref={inputRef}
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor="#BFB1CA"
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={100}
        style={s.input}
        value={value}
        onChangeText={onChange}
      />
      {!!value && (
        <ToolButton
          icon="close"
          label="Clear search"
          onPress={() => onChange('')}
        />
      )}
    </View>
  );
}

export function BrowseRow({
  title,
  detail,
  label,
  onPress,
  icon,
  photo,
  unread,
  stamp,
  trailing,
  accent,
  expanded,
  verified,
}: {
  title: string;
  detail?: string;
  label?: string;
  onPress?: () => void;
  icon?: string;
  photo?: string | null;
  unread?: boolean;
  stamp?: string;
  trailing?: React.ReactNode;
  accent?: string;
  expanded?: boolean;
  verified?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  return (
    <View style={s.row}>
      <Pressable
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={label ? label+(verified?', identity verified':'') : undefined}
        accessibilityState={{disabled: !onPress, expanded}}
        onPress={onPress}
        style={({ pressed }) => [s.rowBody, accent ? s.menuBody : undefined, pressed && s.pressed]}
      >
        <View style={[s.avatar, accent ? [s.menuIcon, {backgroundColor:accent + '20'}] : undefined]}>
          {icon ? (
            <Icon name={icon} color={accent || '#DFBBF7'} size={22} />
          ) : (
            <Text style={s.initials}>{getInitials(title)}</Text>
          )}
          {!!photo && failed !== photo && (
            <Image
              source={{ uri: photo }}
              style={StyleSheet.absoluteFill}
              onError={() => setFailed(photo)}
              resizeMode="cover"
            />
          )}
        </View>
        <View style={s.copy}>
          <View style={s.titleRow}><Text style={[s.name,{flexShrink:1}]}>{title}</Text>{verified && <VerifiedBadge size={16}/>}</View>
          {!!detail && (
            <Text numberOfLines={2} style={s.detail}>
              {detail}
            </Text>
          )}
        </View>
        {(unread || !!stamp) && <View style={{alignItems:'flex-end',gap:6}}>{unread && <View style={s.dot}/>}{!!stamp && <Text style={s.detail}>{stamp}</Text>}</View>}
        {!!onPress && <Icon name={expanded === undefined ? "chevron-right" : expanded ? "chevron-up" : "chevron-down"} size={19} color="#BAAFCB" />}
      </Pressable>
      {trailing}
    </View>
  );
}
const s = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 13,
    backgroundColor: colors.card,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#51415E',
  },
  input: {
    flex: 1,
    minHeight: 48,
    color: 'white',
    fontSize: 15,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  tool: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
  },
  withText: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    gap: 7,
    backgroundColor: colors.card,
  },
  caption: {
    fontFamily: typography.fonts.medium,
    color: colors.textPrimary,
    fontSize: 14,
  },
  active: { backgroundColor: '#513361' },
  pressed: { opacity: 0.65 },
  disabled: { opacity: 0.42 },
  titleRow:{flexDirection:'row',alignItems:'center',gap:5},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#544761',
  },
  menuBody: {minHeight:66, paddingVertical:10, gap:14},
  menuIcon: {width:38,height:38,borderRadius:19},
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    minHeight: 84,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#392943',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: {
    color: '#EDD7FF',
    fontFamily: typography.fonts.bold,
    fontSize: 16,
  },
  copy: { flex: 1, gap: 3 },
  name: {
    fontFamily: typography.fonts.bold,
    color: colors.textPrimary,
    fontSize: 16,
  },
  detail: {
    fontFamily: typography.fonts.regular,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D59BFF' },
});
