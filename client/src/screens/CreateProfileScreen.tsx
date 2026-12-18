import React, {useEffect, useRef, useState} from 'react';
import {Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import CommitmentDropdown from '../components/CommitmentDropdown';
import ProfilePhotoPicker from '../components/ProfilePhotoPicker';
import MainHeader from '../components/MainHeader';
import Screen from '../components/Screen';
import {Spinner, Action, form} from '../components/MatchingForm';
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
  const editing = route.name === 'EditProfileScreen';
  const commitmentOnly = editing && route.params?.section === 'commitment';
  const [trust, setTrust] = useState<{commitment: string | null; linkedinUrl: string | null} | null>(null);
  const [level, setLevel] = useState('');
  const [trustError, setTrustError] = useState('');
  const [trustAttempt, setTrustAttempt] = useState(0);
  useEffect(() => {
    if (!editing) return;
    let live = true;
    setTrustError('');
    api.request<{commitment: string | null; linkedinUrl: string | null}>('/api/media/profile/me')
      .then(value => {
        if (live) {setTrust(value); setLevel(value.commitment ?? '');}
      })
      .catch(e => {if (live) setTrustError(message(e));});
    return () => {live = false;};
  }, [editing, trustAttempt]);
  useEffect(() => {
    let live = true;
    setBusy(true);
    setError('');
    async function load() {
      if (commitmentOnly) return;
      const current = await api.refreshUser();
      if (!live) return;
      if (!current.roleSchema) { navigation.replace('OnboardingReason'); return; }
      const definition = await matching.schema(current.roleSchema.id, attempt > 0);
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
  }, [navigation, attempt, commitmentOnly]);
  const questions = (schema?.roleModules || []).filter(q => q.module.isActive);
  const profileFields = Object.entries(schema?.profileTemplate || {}).map(([key, type]) => ({
    key, ...profileTemplateField(key, type, fields[key]),
  }));
  async function saveCommitment() {
    if (!trust || level === (trust.commitment ?? '')) return;
    await api.request('/api/media/me', {
      method: 'PATCH', body: JSON.stringify({linkedinUrl: trust.linkedinUrl, commitment: level}),
    });
    setTrust({...trust, commitment: level});
  }
  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      if (commitmentOnly) {
        if (!trust) return;
        await saveCommitment();
        navigation.goBack();
        return;
      }
      if (!user || !schema || profileFields.some(field => field.error)) return;
      if (!name.trim()) throw Error('Enter your name.');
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
      if (photo !== (user.profilePhotoUrl || '')) {
        await matching.photo(photo);
        setUser(u => u && ({...u, profilePhotoUrl: photo}));
      }
      if (editing) await saveCommitment();
      await api.refreshUser();
      await finishSetup(user);
      if (route.name === 'EditProfileScreen' && navigation.canGoBack()) navigation.goBack();
      else navigation.reset({index: 0, routes: [{name: 'MainTabNavigator', params: {screen: 'Discover'}}]});
    } catch (e) { setError(message(e)); }
    finally { saving.current = false; setBusy(false); }
  }
  const commitmentField = editing && (trust
    ? <CommitmentDropdown value={level} onChange={setLevel} initiallyOpen={commitmentOnly} disabled={busy}/>
    : trustError ? <View style={{gap:6}}><Text style={form.error}>Commitment level: {trustError}</Text>
        <Action title="Retry commitment level" onPress={() => setTrustAttempt(n => n + 1)}/></View>
      : <Spinner label="Loading commitment level"/>);
  return <Screen scroll contentContainerStyle={form.page}>
    {editing && <MainHeader showBack onBackPress={()=>navigation.goBack()} style={{paddingHorizontal:0}}/>}
    <Text style={[form.title,editing && {textAlign:'center'}]}>{editing ? 'Edit profile' : schema ? schema.roleName + ' profile' : 'Your profile'}</Text>
    {commitmentOnly && <>{commitmentField}
      <Action title="Save commitment" active busy={busy} disabled={!trust || !level || busy} onPress={save}/>
    </>}
    {!commitmentOnly && busy && !schema && <Spinner label="Loading profile"/>}
    {schema && <View style={{gap: 14}} pointerEvents={busy ? 'none' : 'auto'}>
      {editing && <ProfilePhotoPicker portrait value={photo} onChange={setPhoto}/>}
      <ProfileField label="Name" type="TEXT" value={name} onChange={v => setName(String(v ?? ''))}/>
      {commitmentField}
      {editing && !!user?.email && <View style={{gap:6}}><Text style={form.label}>Email</Text>
        <Text selectable style={[form.input,{textAlignVertical:'center',paddingVertical:12,color:'#CFC2DA'}]}>{user.email}</Text>
      </View>}
      {editing && !profileFields.some(({key}) => ['contactnumber','phonenumber','phone','mobile','mobilenumber'].includes(key.toLowerCase().replace(/[^a-z0-9]/g,''))) && <View style={{gap:6}}>
        <Text style={form.label}>Contact number</Text>
        <Text style={[form.input,{paddingVertical:12,color:'#B7A9C2'}]}>Unavailable for this role</Text>
      </View>}
      {!editing && <ProfilePhotoPicker value={photo} onChange={setPhoto}/>}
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
    {!commitmentOnly && (schema ? <Action title={editing ? "Update profile" : "Save profile"} active busy={busy} onPress={save}/> : !busy && <Action title="Try again" onPress={() => setAttempt(a => a + 1)}/>)}
    {!busy && (route.name === 'EditProfileScreen' ? <Action title="Back" onPress={() => navigation.goBack()}/> :
      <Action title="Choose role" onPress={() => navigation.replace('OnboardingReason')}/>)}
  </Screen>;
}
