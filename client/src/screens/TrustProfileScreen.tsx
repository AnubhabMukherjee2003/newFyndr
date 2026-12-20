import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {browseCache} from '../services/browseCache';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { BrowseRow, ToolButton } from '../components/BrowseControls';
import CommitmentDropdown from '../components/CommitmentDropdown';
import VerifiedBadge, {verifiedColor} from '../components/VerifiedBadge';
import Screen from '../components/Screen';
import {Spinner, Action, Field, form} from '../components/MatchingForm';
import { useAppDialog } from '../components/AppDialog';
import api,{User} from '../services/api';
import { message } from '../services/matching';

type Asset = { id: string; slot: string; filename: string; path: string };
type Trust = {
  linkedinUrl: string | null;
  commitment: string | null;
  isVerified?: boolean;
  assets: Asset[];
};
type Upload = { uri: string; name: string; type: string; size?: number | null };
export default function TrustProfileScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'TrustProfile'>) {
  const owner = route.params?.personId ?? 'me',
    mine = owner === 'me';
  const endpoint = '/api/media/profile/' + encodeURIComponent(owner);
  const [profile, setProfile] = useState<Trust | null>(null),
    [linkedin, setLinkedin] = useState(''),
    [commitment, setCommitment] = useState('');
  const [error, setError] = useState(''),
    [workStatus, setWorkStatus] = useState<'saving' | 'working' | null>(null),
    [revision, setRevision] = useState(0);
  const [identity,setIdentity]=useState<User['identityVerificationStatus']>();
  const [editingLink, setEditingLink] = useState(false);
  const busy = workStatus !== null;
  const { showDialog, dialog } = useAppDialog();
  useEffect(() => {
    let live = true;
    api
      .request<Trust>(endpoint)
      .then(p => {
        if (live) {
          setProfile(p);
          setLinkedin(p.linkedinUrl || '');
          setCommitment(p.commitment || '');
        }
      })
      .catch(e => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [endpoint, revision]);
  async function perform(work: () => Promise<void>, status: 'saving' | 'working' = 'working') {
    if (busy) return;
    setWorkStatus(status);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(message(e));
    } finally {
      setWorkStatus(null);
    }
  }
  async function upload(slot: string) {
    let file: Upload;
    const picker = await import('@react-native-documents/picker');
    try {
      const [pdf] = await picker.pick({ type: [picker.types.pdf] });
      file = {
        uri: pdf.uri,
        name: pdf.name || 'document.pdf',
        type: 'application/pdf',
        size: pdf.size,
      };
    } catch (e) {
      if (
        picker.isErrorWithCode(e) &&
        e.code === picker.errorCodes.OPERATION_CANCELED
      )
        return;
      throw e;
    }
    const limit = 8;
    if (file.size && file.size > limit * 1024 * 1024)
      throw Error('Choose a file under ' + limit + ' MB.');
    const body = new FormData();
    body.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as never);
    await api.request('/api/media/me/' + slot, { method: 'PUT', body });
    setProfile(await api.request<Trust>(endpoint));
  }
  async function open(slot: string) {
    const fresh = await api.request<Trust>(endpoint);
    const asset = fresh.assets.find(a => a.slot === slot);
    if (!asset) throw Error('This file is no longer available.');
    await Linking.openURL(api.baseUrl + asset.path);
  }
  const documents = ['document1', 'document2', 'document3'];
  const assets = (profile?.assets ?? []).filter(asset => asset.slot === 'intro' || documents.includes(asset.slot));
  const nextDocument = documents.find(
    slot => !assets.some(a => a.slot === slot),
  );
  const slots = mine
    ? [
        'intro',
        ...documents.filter(slot => assets.some(a => a.slot === slot)),
      ]
    : assets.map(a => a.slot);
  useFocusEffect(useCallback(()=>{
    if(!mine)return;
    let live=true;
    api.getIdentityVerificationStatus().then(result=>{if(live)setIdentity(result.status);}).catch(()=>{if(live)setIdentity(undefined);});
    return()=>{live=false;};
  },[mine]));
  const refreshRecording = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!refreshRecording.current) return;
    let live = true;
    api.request<Trust>(endpoint).then(fresh => {
      if (live) {
        setProfile(current => current && {...current, assets: fresh.assets});
        refreshRecording.current = false;
      }
    }).catch(e => {if (live) setError(message(e));});
    return () => {live = false;};
  }, [endpoint]));
  function recordIntroduction() {
    refreshRecording.current = true;
    navigation.navigate('RecordIntroVideoScreen');
  }
  function chooseIntroduction() {
    refreshRecording.current = true;
    navigation.navigate('RecordIntroVideoScreen',{pickFromLibrary:true});
  }
  function watchIntroduction() {
    refreshRecording.current = mine;
    navigation.navigate('SavedIntroVideoScreen',{personId:owner});
  }
  function remove(slot: string, filename: string) {
    showDialog('Remove this file?', filename, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          perform(async () => {
            await api.request('/api/media/me/' + slot, { method: 'DELETE' });
            browseCache.invalidate('trust/me');
            setProfile(await api.request<Trust>(endpoint));
          }),
      },
    ]);
  }
  return (
    <Screen scroll contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <ToolButton
          icon="arrow-left"
          label="Back"
          onPress={() => navigation.goBack()}
        />
        <Text accessibilityRole="header" style={[form.title, styles.title]}>Trust profile</Text>
        <View style={styles.headerSpacer}/>
      </View>
      {!!error && (
        <>
          <Text style={form.error}>{error}</Text>
          <Action
            title="Reload"
            onPress={() => {
              setError('');
              setRevision(n => n + 1);
            }}
          />
        </>
      )}
      {profile ? (
        <>
          {mine ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Profile details</Text>
              <View style={styles.group}>
                <BrowseRow icon={identity==='VERIFIED'?'check-decagram':'card-account-details-outline'} accent={identity==='VERIFIED'?verifiedColor:'#D6A4FF'} title="Identity verification" detail="Aadhaar verification"
                  onPress={()=>navigation.navigate('IdentityVerificationScreen')}
                  trailing={<Text style={[styles.status,identity==='VERIFIED'&&{color:verifiedColor}]}>{identity==='VERIFIED'?'Verified':identity==='PENDING'?'Pending':['FAILED','EXPIRED'].includes(identity??'')?'Retry':'Verify'}</Text>}/>
                <CommitmentDropdown value={commitment} onChange={setCommitment} disabled={busy} menuRow/>
                <BrowseRow icon="linkedin" accent="#85BFFF" title="LinkedIn profile" detail={linkedin || 'Add your profile link'}
                  expanded={editingLink} onPress={busy ? undefined : () => setEditingLink(!editingLink)}/>
                {editingLink && <Field accessibilityLabel="LinkedIn profile URL" editable={!busy} value={linkedin} onChangeText={setLinkedin}
                  autoCapitalize="none" keyboardType="url" placeholder="https://www.linkedin.com/in/…"/>}
              </View>
              {(linkedin.trim() !== (profile.linkedinUrl ?? '') || commitment.trim() !== (profile.commitment ?? '') || workStatus === 'saving') && (
              <Action
                title="Save trust profile"
                busy={workStatus === 'saving'}
                active
                disabled={busy}
                onPress={() =>
                  perform(async () => {
                    await api.request('/api/media/me', {
                      method: 'PATCH',
                      body: JSON.stringify({
                        linkedinUrl: linkedin.trim() || null,
                        commitment: commitment.trim() || null,
                      }),
                    });
                    setProfile({
                      ...profile,
                      linkedinUrl: linkedin.trim() || null,
                      commitment: commitment.trim() || null,
                    });
                    showDialog(
                      'Trust profile saved',
                      'Your profile has been updated.',
                    );
                  }, 'saving')
                }
              />)}
            </View>
          ) : (
            <View style={form.card}>
              {profile.isVerified && <View style={form.row}><VerifiedBadge/><Text style={[form.label,{color:verifiedColor}]}>Identity verified</Text></View>}
              {profile.commitment && (
                <Text style={form.body}>{profile.commitment}</Text>
              )}
              {profile.linkedinUrl && (
                <Action
                  title="Open LinkedIn profile"
                  onPress={() =>
                    perform(() => Linking.openURL(profile.linkedinUrl!))
                  }
                />
              )}
              {!profile.isVerified && !profile.commitment &&
                !profile.linkedinUrl &&
                !assets.length && (
                  <Text style={form.body}>No trust details shared yet.</Text>
                )}
            </View>
          )}
          {(slots.length > 0 || mine) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Media &amp; files</Text>
              <View style={styles.group}>
              {mine && <BrowseRow icon="video-outline" accent="#D6A4FF" title="Record yourself"
                detail="Record your introduction" onPress={busy ? undefined : recordIntroduction}/>}
              {slots.map(slot => {
                const asset = assets.find(a => a.slot === slot);
                const title =
                  slot === 'intro'
                    ? 'Intro video'
                    : 'Document ' + slot.slice(-1);
                const pick = slot === 'intro' ? chooseIntroduction : () => perform(() => upload(slot));
                const openAsset = slot === 'intro' ? watchIntroduction : () => perform(() => open(slot));
                return (
                  <BrowseRow
                    accent={slot === 'intro' ? '#D6A4FF' : '#92D6D0'}
                    key={slot}
                    title={slot === 'intro' && !asset ? 'Choose saved video' : title}
                    icon={
                      slot === 'intro'
                        ? (asset ? 'play-circle-outline' : 'video-outline')
                        : 'file-document-outline'
                    }
                    detail={
                      (slot === 'intro' && asset ? 'Play introduction · ' + asset.filename : asset?.filename) ??
                      (slot === 'intro'
                        ? 'Preview from your library · up to 16 MB'
                        : 'PDF · up to 8 MB')
                    }
                    label={(asset ? 'Open ' : 'Add ') + title}
                    onPress={
                      busy
                        ? undefined
                        : asset
                        ? openAsset
                        : pick
                    }
                    trailing={
                      mine &&
                      asset && (
                        <ToolButton
                          icon="dots-horizontal"
                          label={'Manage ' + title}
                          disabled={busy}
                          onPress={() =>
                            showDialog(title, asset.filename, [
                              { text: 'Replace', onPress: pick },
                              {
                                text: 'Remove',
                                style: 'destructive',
                                onPress: () => remove(slot, asset.filename),
                              },
                              { text: 'Cancel', style: 'cancel' },
                            ])
                          }
                        />
                      )
                    }
                  />
                );
              })}
              {mine && nextDocument && (
                <BrowseRow icon="file-plus-outline" accent="#92D6D0" title="Add document" label="Add PDF document"
                  detail="PDF · up to 8 MB" onPress={busy ? undefined : () => perform(() => upload(nextDocument))}/>
              )}
              </View>
            </View>
          )}
        </>
      ) : (
        !error && <Spinner label="Loading profile…"/>
      )}
      {workStatus === 'working' && <Spinner label="Working…"/>}
      {dialog}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page:{paddingHorizontal:18, paddingTop:8, paddingBottom:28, gap:20},
  header:{flexDirection:'row', alignItems:'center'},
  title:{flex:1,textAlign:'center'}, headerSpacer:{width:48},
  section:{gap:8},
  sectionTitle:{color:'#CEBED8',fontFamily:'Inter-Medium',fontSize:14,marginLeft:4},
  group:{paddingHorizontal:14,paddingVertical:3,borderRadius:18,backgroundColor:'#211B31',borderWidth:1,borderColor:'#392D47'},
  status:{color:'#E3C596',backgroundColor:'#392E30',borderRadius:10,paddingVertical:4,paddingHorizontal:8,fontSize:11,fontFamily:'Inter-Medium'},
});
