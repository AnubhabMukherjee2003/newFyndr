import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {form} from './MatchingForm';
import {Person, Role} from '../services/matching';

function display(value: unknown): string {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(display).filter(Boolean).join(', ');
  if (typeof value === 'object') return Object.entries(value).map(([k, v]) => k + ': ' + display(v)).join(', ');
  return String(value);
}
export default function PersonCard({person, role, score, coverage, tier, details, children}: {
  person: Person; role?: Role | null; score?: number | null; coverage?: number; tier?: 'SCORED' | 'BASE'; details?: boolean; children?: React.ReactNode;
}) {
  return <View style={form.card}>
    {person.profilePhotoUrl ? <Image source={{uri: person.profilePhotoUrl}} style={styles.photo} resizeMode="cover" accessibilityLabel={person.name}/> : <View style={styles.avatar}><Text style={form.label}>{person.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}</Text></View>}
    <Text style={form.label}>{person.name}</Text>
    {role && <Text style={form.body}>{role.roleName}</Text>}
    {tier === 'BASE' && <Text style={form.body}>No comparable answers yet</Text>}
    {typeof score === 'number' && <Text style={form.body}>{Math.round(score * 100)}% match</Text>}
    {tier === 'SCORED' && typeof coverage === 'number' && <Text style={form.body}>{Math.round(coverage * 100)}% of matching criteria compared</Text>}
    {details && Object.entries(person.profileData || {}).map(([key, value]) => {
      const text = display(value);
      return text ? <View key={key}><Text style={form.label}>{key}</Text><Text style={form.body}>{text}</Text></View> : null;
    })}
    {children}
  </View>;
}
const styles = StyleSheet.create({avatar: {width: 52, height: 52, borderRadius: 26, backgroundColor: '#673B8C', alignItems: 'center', justifyContent: 'center'}, photo: {width: '100%', height: 170, borderRadius: 10}});
