import React from 'react';
import {Text, View} from 'react-native';
import {Action, Field, form} from './MatchingForm';
import {Answer, InputType} from '../services/matching';

export type Draft = Answer | {min?: string | number; max?: string | number} | undefined;
export function fieldValue(type: InputType | 'url', draft: Draft, label: string): Answer | undefined {
  if (draft == null || typeof draft === 'string' && !draft.trim() || Array.isArray(draft) && !draft.length) return undefined;
  if (type === 'RANGE') {
    if (typeof draft !== 'object' || Array.isArray(draft)) throw Error(label + ' needs a minimum and maximum.');
    const {min, max} = draft;
    if (!String(min ?? '').trim() && !String(max ?? '').trim()) return undefined;
    if (!String(min ?? '').trim() || !String(max ?? '').trim() || !Number.isFinite(Number(min)) || !Number.isFinite(Number(max)) || Number(min) > Number(max)) {
      throw Error(label + ' needs a valid minimum and maximum.');
    }
    return {min: Number(min), max: Number(max)};
  }
  if (type === 'NUMBER') {
    const number = Number(draft);
    if (!Number.isFinite(number)) throw Error(label + ' needs a number.');
    return number;
  }
  if (type === 'url' && !/^https?:\/\/[^\s/]+(?:[/?#][^\s]*)?$/i.test(String(draft).trim())) throw Error(label + ' needs a full http or https URL.');
  return typeof draft === 'string' ? draft.trim() : draft as Answer;
}
// Template keys are admin-defined and can use spaces, snake case or camel case.
export function profileTemplateField(key: string, type: string, draft: Draft) {
  const keyName = key.toLowerCase().replace(/[\s_-]+/g, '');
  const text = String(draft ?? '').trim();
  if (keyName === 'startupname') {
    const error = text && !/[\p{L}\p{Nd}]/u.test(text)
      ? 'Include at least one letter or digit in the startup name.' : undefined;
    return {type: 'TEXT' as const, value: text || undefined, error};
  }
  if (keyName === 'teamsize') {
    const size = Number(text);
    const error = text && (!/^[0-9]+$/.test(text) || !Number.isSafeInteger(size) || size < 1)
      ? 'Enter a whole number of 1 or more.' : undefined;
    return {type: 'NUMBER' as const, value: text ? size : undefined, error};
  }
  const inputType: InputType | 'url' = type === 'number' ? 'NUMBER' : type === 'url' ? 'url' : 'TEXT';
  try {
    return {type: inputType, value: fieldValue(inputType, draft, key)};
  } catch (error) {
    return {type: inputType, error: error instanceof Error ? error.message : 'Check this field.'};
  }
}

export default function ProfileField({label, type, value, options, onChange, error}: {
  label: string; type: InputType | 'url'; value: Draft; options?: {value: string; label?: string}[];
  error?: string;
  onChange: (value: Draft) => void;
}) {
  let input;
  if (type === 'BOOLEAN') {
    input = <View style={form.row}>{[true, false].map(choice => <Action key={String(choice)} title={choice ? 'Yes' : 'No'}
      active={value === choice} onPress={() => onChange(choice === value ? undefined : choice)}/>)}</View>;
  } else if (type === 'MULTI_SELECT' || type === 'SINGLE_SELECT') {
    const choices = Array.isArray(value) ? value : [];
    input = <View style={form.row}>{options?.map(option => {
      const selected = type === 'MULTI_SELECT' ? choices.includes(option.value) : value === option.value;
      return <Action key={option.value} title={option.label || option.value} active={selected} onPress={() => {
        if (type === 'SINGLE_SELECT') onChange(selected ? undefined : option.value);
        else onChange(selected ? choices.filter(v => v !== option.value) : [...choices, option.value]);
      }}/>;
    })}</View>;
  } else if (type === 'RANGE') {
    const range = typeof value === 'object' && !Array.isArray(value) ? value : {};
    input = <>{(['min', 'max'] as const).map(key => <Field key={key} accessibilityLabel={label + ' ' + key}
      placeholder={key === 'min' ? 'Minimum' : 'Maximum'} keyboardType="numbers-and-punctuation"
      value={String(range[key] ?? '')} onChangeText={text => onChange({...range, [key]: text})}/>)}</>;
  } else {
    input = <Field accessibilityLabel={label} multiline={type === 'TEXTAREA'} keyboardType={type === 'NUMBER' ? 'numbers-and-punctuation' : type === 'url' ? 'url' : 'default'}
      value={String(value ?? '')} onChangeText={onChange}/>;
  }
  return <View style={form.card}><Text style={form.label}>{label}</Text>{input}
    {!!error && <Text accessibilityLiveRegion="polite" style={form.error}>{error}</Text>}
  </View>;
}
