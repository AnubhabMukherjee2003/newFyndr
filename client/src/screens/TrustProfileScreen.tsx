import React, { useEffect, useState } from 'react';
import {
  Linking,
  PermissionsAndroid,
  Platform,
  Text,
  View,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { BrowseRow, ToolButton } from '../components/BrowseControls';
import Screen from '../components/Screen';
import {Spinner, Action, Field, form} from '../components/MatchingForm';
import { useAppDialog } from '../components/AppDialog';
import api from '../services/api';
import { message } from '../services/matching';

type Asset = { id: string; slot: string; filename: string; path: string };
type Trust = {
  linkedinUrl: string | null;
  commitment: string | null;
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
  async function upload(slot: string, record = false) {
    let file: Upload;
    if (slot === 'intro') {
      if (record && Platform.OS === 'android') {
        const permissions = [
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ];
        const granted = await PermissionsAndroid.requestMultiple(permissions);
        if (permissions.some(p => granted[p] !== 'granted'))
          throw Error(
            'Allow camera and microphone access to record your intro.',
          );
      }
      const options = {
        mediaType: 'video' as const,
        videoQuality: 'medium' as const,
        durationLimit: 30,
      };
      const result = record
        ? await launchCamera(options)
        : await launchImageLibrary(options);
      if (result.didCancel) return;
      const v = result.assets?.[0];
      if (!v?.uri)
        throw Error(result.errorMessage || 'Could not open the video.');
      file = {
        uri: v.uri,
        name: v.fileName || 'intro.mp4',
        type: v.type || 'video/mp4',
        size: v.fileSize,
      };
    } else {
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
    }
    const limit = slot === 'intro' ? 16 : 8;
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
  function chooseVideo() {
    showDialog(
      'Intro video',
      'Record a short introduction or choose a saved video.',
      [
        {
          text: 'Record video',
          onPress: () => perform(() => upload('intro', true)),
        },
        { text: 'Choose video', onPress: () => perform(() => upload('intro')) },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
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
            setProfile(await api.request<Trust>(endpoint));
          }),
      },
    ]);
  }
  return (
    <Screen scroll contentContainerStyle={form.page}>
      <View style={form.row}>
        <ToolButton
          icon="arrow-left"
          label="Back"
          onPress={() => navigation.goBack()}
        />
        <Text style={form.title}>Trust profile</Text>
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
            <View style={form.card}>
              <Text style={form.label}>LinkedIn profile</Text>
              <Field
                value={linkedin}
                onChangeText={setLinkedin}
                autoCapitalize="none"
                keyboardType="url"
                placeholder="https://www.linkedin.com/in/…"
              />
              <Text style={form.label}>Commitment</Text>
              <Field
                value={commitment}
                onChangeText={setCommitment}
                maxLength={160}
                placeholder="How much time can you commit?"
              />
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
              />
            </View>
          ) : (
            <View style={form.card}>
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
              {!profile.commitment &&
                !profile.linkedinUrl &&
                !assets.length && (
                  <Text style={form.body}>No trust details shared yet.</Text>
                )}
            </View>
          )}
          {(slots.length > 0 || mine) && (
            <View>
              <Text style={form.label}>Media &amp; files</Text>
              {slots.map(slot => {
                const asset = assets.find(a => a.slot === slot);
                const title =
                  slot === 'intro'
                    ? 'Intro video'
                    : 'Document ' + slot.slice(-1);
                const pick =
                  slot === 'intro'
                    ? chooseVideo
                    : () => perform(() => upload(slot));
                return (
                  <BrowseRow
                    key={slot}
                    title={title}
                    icon={
                      slot === 'intro'
                        ? 'video-outline'
                        : 'file-document-outline'
                    }
                    detail={
                      asset?.filename ??
                      (slot === 'intro'
                        ? 'MP4 or MOV · up to 16 MB'
                        : 'PDF · up to 8 MB')
                    }
                    label={(asset ? 'Open ' : 'Add ') + title}
                    onPress={
                      busy
                        ? undefined
                        : asset
                        ? () => perform(() => open(slot))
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
                <View style={{ alignSelf: 'flex-start', marginTop: 6 }}>
                  <ToolButton
                    icon="paperclip"
                    caption="Add document"
                    label="Add PDF document"
                    disabled={busy}
                    onPress={() => perform(() => upload(nextDocument))}
                  />
                </View>
              )}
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
