import React, {useEffect, useRef, useState} from 'react';
import {Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import Screen from '../components/Screen';
import {Action, form} from '../components/MatchingForm';
import ProfileField, {Draft, fieldValue, profileTemplateField} from '../components/ProfileField';
import api, {User} from '../services/api';
import {Answer, finishSetup, matching, message, Question, Schema} from '../services/matching';
import {RootStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateProfileScreen' | 'EditProfileScreen'>;
const questionLabel = (q: Question) => (q.direction === 'REQUIRE' ? q.requirementQuestion : q.module.providerQuestion) || q.module.name;

export default function CreateProfileScreen({navigation, route}: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [schema, setSchema] = useState<Schema | null>(null);
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState('');
  const [fields, setFields] = useState<Record<string, Draft>>({});
  const [answers, setAnswers] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const saving = useRef(false);
  useEffect(() => {
    let live = true;
    setBusy(true);
    setError('');
    async function load() {
      const current = await api.refreshUser();
      if (!live) return;
      if (!current.roleSchema) { navigation.replace('OnboardingReason'); return; }
      const definition = await matching.schema(current.roleSchema.id);
      if (!live) return;
      setUser(current);
      setSchema(definition);
      setName(current.fullName);
      setPhoto(current.profilePhotoUrl || '');
      setFields(Object.fromEntries(Object.keys(definition.profileTemplate || {}).map(key => [key, String(current.profileData?.[key] ?? '')])));
      setAnswers(Object.fromEntries((current.moduleAnswers || []).map(a => [a.roleModuleId, a.value])));
    }
    load().catch(e => {if (live) setError(message(e));}).finally(() => {if (live) setBusy(false);});
    return () => {live = false;};
  }, [navigation, attempt]);
  const questions = (schema?.roleModules || []).filter(q => q.module.isActive);
  const profileFields = Object.entries(schema?.profileTemplate || {}).map(([key, type]) => ({
    key, ...profileTemplateField(key, type, fields[key]),
  }));
  async function save() {
    if (!user || !schema || saving.current || profileFields.some(field => field.error)) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      if (!name.trim()) throw Error('Enter your name.');
      const photoUrl = String(fieldValue('url', photo, 'Profile photo') || '');
      const data = {...user.profileData};
      for (const {key, value} of profileFields) {
        if (value === undefined) delete data[key]; else data[key] = value;
      }
      const previous = new Map(user.moduleAnswers?.map(a => [a.roleModuleId, a.value]));
      const updated: {roleModuleId: string; value: Answer}[] = [];
      const cleared: string[] = [];
      for (const q of questions) {
        const value = fieldValue(q.module.inputType, answers[q.id], questionLabel(q));
        if (value === undefined) { if (previous.has(q.id)) cleared.push(q.id); }
        else if (JSON.stringify(value) !== JSON.stringify(previous.get(q.id))) updated.push({roleModuleId: q.id, value});
      }
      // Refresh the baseline after each successful write so a partial save can be edited and retried.
      if (name.trim() !== user.fullName || JSON.stringify(data) !== JSON.stringify(user.profileData || {})) {
        await matching.profile(name.trim(), data);
        setUser(u => u && ({...u, fullName: name.trim(), profileData: data}));
      }
      if (updated.length) {
        await matching.answers(updated);
        updated.forEach(a => previous.set(a.roleModuleId, a.value));
        const saved = Array.from(previous, ([roleModuleId, value]) => ({roleModuleId, value}));
        setUser(u => u && ({...u, moduleAnswers: saved}));
      }
      for (const key of cleared) {
        await matching.clearAnswer(key);
        setUser(u => u && ({...u, moduleAnswers: u.moduleAnswers?.filter(a => a.roleModuleId !== key)}));
      }
      if (photoUrl !== (user.profilePhotoUrl || '')) {
        await matching.photo(photoUrl);
        setUser(u => u && ({...u, profilePhotoUrl: photoUrl}));
      }
      await api.refreshUser();
      await finishSetup(user);
      if (route.name === 'EditProfileScreen' && navigation.canGoBack()) navigation.goBack();
      else navigation.reset({index: 0, routes: [{name: 'MainTabNavigator', params: {screen: 'Discover'}}]});
    } catch (e) { setError(message(e)); }
    finally { saving.current = false; setBusy(false); }
  }
  return <Screen scroll contentContainerStyle={form.page}>
    <Text style={form.title}>{schema ? schema.roleName + ' profile' : 'Your profile'}</Text>
    {busy && <Text style={form.body}>{schema ? 'Saving…' : 'Loading profile…'}</Text>}
    {schema && <View style={{gap: 14}} pointerEvents={busy ? 'none' : 'auto'}>
      <ProfileField label="Name" type="TEXT" value={name} onChange={v => setName(String(v ?? ''))}/>
      <ProfileField label="Profile photo URL" type="url" value={photo} onChange={v => setPhoto(String(v ?? ''))}/>
      {profileFields.map(({key, type, error: fieldError}) => <ProfileField key={key} label={key} type={type} value={fields[key]} error={fieldError}
        onChange={v => setFields(old => ({...old, [key]: v}))}/>)}
      {(['PROVIDE', 'REQUIRE'] as const).map(direction => {
        const group = questions.filter(q => q.direction === direction);
        if (!group.length) return null;
        return <View key={direction} style={{gap: 12}}>
          <Text style={form.label}>{direction === 'PROVIDE' ? 'What you offer' : 'What you’re looking for'}</Text>
          {group.map(q => <ProfileField key={q.id} label={questionLabel(q)} type={q.module.inputType} options={q.module.options}
            value={answers[q.id]} onChange={v => setAnswers(old => ({...old, [q.id]: v}))}/>)}
        </View>;
      })}
    </View>}
    {!!error && <Text accessibilityLiveRegion="polite" style={form.error}>{error}</Text>}
    {schema ? <Action title="Save profile" active disabled={busy} onPress={save}/> : !busy && <Action title="Try again" onPress={() => setAttempt(a => a + 1)}/>}
    {!busy && (route.name === 'EditProfileScreen' ? <Action title="Back" onPress={() => navigation.goBack()}/> :
      <Action title="Choose role" onPress={() => navigation.replace('OnboardingReason')}/>)}
  </Screen>;
}
