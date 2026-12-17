import React, {useState} from 'react';
import {ActivityIndicator, View, Pressable, StyleSheet, Text, TextInput, TextInputProps} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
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
  button: {minHeight: 46, justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#271E3C', borderColor: '#75628F', alignItems: 'center'},
  pressed: {opacity: 0.78},
  active: {backgroundColor: '#7034AA', borderColor: '#9867C9'},
  disabled: {opacity: 0.5},
  buttonText: {fontFamily: typography.fonts.medium, color: colors.textPrimary, fontSize: 15},
});
export function Spinner({label, color = '#D2A8FF'}: {label: string; color?: string}) {
  return <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={label} color={color}/>;
}

export function Action({title, onPress, active, disabled, busy}: {title: string; onPress: () => void; active?: boolean; disabled?: boolean; busy?: boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled: disabled || busy, selected: active, busy}} disabled={disabled || busy} onPress={onPress}
    style={({pressed}) => [form.button, active && form.active, pressed && form.pressed, disabled && form.disabled]}>{busy ? <Spinner label={title} color="white"/> : <Text style={form.buttonText}>{title}</Text>}</Pressable>;
}
export function Field({onFocus, onBlur, style, ...props}: TextInputProps & {ref?: React.Ref<TextInput>}) {
  const [focused, setFocused] = useState(false);
  return <TextInput {...props} underlineColorAndroid="transparent" selectionColor="#CF9CFF"
    placeholderTextColor={props.placeholderTextColor ?? '#AAA0B8'}
    style={[form.input, style, focused && {borderColor: '#C597F5'}]}
    onFocus={event => {setFocused(true); onFocus?.(event);}}
    onBlur={event => {setFocused(false); onBlur?.(event);}}/>;
}

export function PasswordField({style, ...props}: TextInputProps & {ref?: React.Ref<TextInput>}) {
  const [visible, setVisible] = useState(false);
  return <View style={{justifyContent: 'center'}}>
    <Field {...props} secureTextEntry={!visible} style={[style, {paddingRight: 54}]}/>
    <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Hide password' : 'Show password'}
      disabled={props.editable === false} hitSlop={2} onPress={() => setVisible(v => !v)}
      style={{position: 'absolute', right: 2, height: 44, width: 44, alignItems: 'center', justifyContent: 'center'}}>
      <Icon name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color="#DDCAE8"/>
    </Pressable>
  </View>;
}
