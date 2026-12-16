import React, {useState} from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {getInitials, roleAccent} from '../styles/discoverCard';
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
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const photo = person.profilePhotoUrl;
  const avatar = <View style={[styles.avatar, role && {borderWidth: 1, borderColor: roleAccent(role.roleName)}]}><Text style={form.label}>{getInitials(person.name)}</Text></View>;
  const fields = details ? Object.entries(person.profileData || {}).map(([key, value]) => [key, display(value).trim()]).filter(([, text]) => text.length > 0) : [];
  return <View style={form.card}>
    {photo && photo !== failedPhoto && <Image source={{uri: photo}} style={styles.photo} resizeMode="cover" accessibilityLabel={person.name} onError={() => setFailedPhoto(photo)}/>}
    <View style={styles.identity}>
      {(!photo || failedPhoto === photo) && avatar}
      <View style={styles.identityText}>
        <Text style={details ? form.title : form.label}>{person.name}</Text>
        {!!role && <Text style={form.body}>{role.roleName}</Text>}
      </View>
    </View>
    {details && (score !== undefined || tier) && <Text style={form.label}>Your match score</Text>}
    {typeof score === 'number' && <Text style={form.label}>{Math.round(score * 100)}% match</Text>}
    {tier === 'BASE' && <Text style={form.body}>No match score yet</Text>}
    {details && tier === 'BASE' && <Text style={form.body}>A score appears when one of your preferences can be compared with an answer this person provided.</Text>}
    {tier === 'SCORED' && typeof coverage === 'number' && <Text style={form.body}>{Math.round(coverage * 100)}% of matching criteria compared</Text>}
    {details && <View style={styles.fields}>
      <Text style={form.label}>Profile details</Text>
      {fields.length ? fields.map(([key, text]) => <View key={key}><Text style={form.body}>{key}</Text><Text style={form.label}>{text}</Text></View>)
        : <Text style={form.body}>This person hasn’t shared additional profile details.</Text>}
    </View>}
    {children}
  </View>;
}
const styles = StyleSheet.create({identity: {flexDirection: 'row', alignItems: 'center', gap: 12}, identityText: {flex: 1}, fields: {gap: 10, borderTopWidth: 1, borderTopColor: '#45395A', marginTop: 4, paddingTop: 14}, avatar: {width: 52, height: 52, borderRadius: 26, backgroundColor: '#673B8C', alignItems: 'center', justifyContent: 'center'}, photo: {width: '100%', height: 170, borderRadius: 10}});
