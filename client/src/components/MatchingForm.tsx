import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, TextInputProps} from 'react-native';
import {colors, typography} from '../styles/theme';

export const form = StyleSheet.create({
  page: {padding: 20, gap: 16},
  title: {fontFamily: typography.fonts.display, fontSize: 24, color: colors.textPrimary},
  label: {fontFamily: typography.fonts.bold, color: colors.textPrimary, fontSize: 16},
  body: {color: colors.textSecondary, fontSize: 15, lineHeight: 22},
  error: {color: '#FFB8BB', fontSize: 15},
  card: {backgroundColor: colors.card, padding: 16, borderRadius: 16, gap: 10, borderWidth: 1, borderColor: colors.cardBorder},
  row: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10},
  input: {borderWidth: 1, borderColor: '#63587E', color: colors.textPrimary, backgroundColor: colors.card, paddingHorizontal: 12, minHeight: 46, borderRadius: 10},
  button: {borderWidth: 1, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 16, borderColor: '#775899', alignItems: 'center'},
  active: {backgroundColor: '#7135A6'},
  disabled: {opacity: 0.5},
  buttonText: {fontFamily: typography.fonts.medium, color: colors.textPrimary, fontSize: 15},
});
export function Action({title, onPress, active, disabled}: {title: string; onPress: () => void; active?: boolean; disabled?: boolean}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled, selected: active}} disabled={disabled} onPress={onPress}
    style={[form.button, active && form.active, disabled && form.disabled]}><Text style={form.buttonText}>{title}</Text></Pressable>;
}
export function Field({onFocus, onBlur, style, ...props}: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return <TextInput {...props} underlineColorAndroid="transparent" selectionColor="#CF9CFF"
    placeholderTextColor={props.placeholderTextColor ?? '#AAA0B8'}
    style={[form.input, style, focused && {borderColor: '#C597F5'}]}
    onFocus={event => {setFocused(true); onFocus?.(event);}}
    onBlur={event => {setFocused(false); onBlur?.(event);}}/>;
}
