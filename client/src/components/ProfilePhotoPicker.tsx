import React, {useState} from 'react';
import {Image, Pressable, Text, View} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import ImagePicker from 'react-native-image-crop-picker';
import {Action, form} from './MatchingForm';

export default function ProfilePhotoPicker({value, onChange, portrait = false}: {portrait?: boolean; value: string; onChange: (photo: string) => void}) {
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  async function choose() {
    setPicking(true);
    setError('');
    try {
      const image = await ImagePicker.openPicker({
        mediaType: 'photo', cropping: true, width: 320, height: 320,
        includeBase64: true, forceJpg: true, compressImageQuality: 0.65,
        compressImageMaxWidth: 320, compressImageMaxHeight: 320,
      });
      // Keep the complete JSON request under the server's 100 KiB parser limit.
      if (!image.data || image.data.length > 96 * 1024 || !['image/jpeg', 'image/png'].includes(image.mime)) {
        throw Error('This photo could not fit. Choose a different photo or crop it more closely.');
      }
      onChange('data:' + image.mime + ';base64,' + image.data);
    } catch (e) {
      if ((e as {code?: string})?.code !== 'E_PICKER_CANCELLED') {
        setError(e instanceof Error ? e.message : 'Could not open your photos. Check photo access and try again.');
      }
    } finally { setPicking(false); }
  }
  if (portrait) return <View style={{alignItems:'center',gap:8}}>
    <Pressable disabled={picking} accessibilityRole="button" accessibilityLabel={value ? "Change photo" : "Choose photo"} onPress={choose}
      style={{width:106,height:106,borderRadius:53,borderWidth:2,borderColor:'#DD78CF',alignItems:'center',justifyContent:'center'}}>
      {value ? <Image source={{uri:value}} style={{width:100,height:100,borderRadius:50}}/> : <Icon name="account-outline" size={42} color="#DABED8"/>}
      <View style={{position:'absolute',bottom:0,right:0,padding:5,borderRadius:15,backgroundColor:'white'}}>
        <Icon name="pencil" size={16} color="#762F78"/>
      </View>
    </Pressable>
    {!!value && <Pressable accessibilityRole="button" accessibilityLabel="Remove photo" disabled={picking} onPress={()=>{setError('');onChange('');}} style={{minHeight:44,justifyContent:'center'}}>
      <Text style={form.body}>Remove photo</Text>
    </Pressable>}
    {!!error && <Text accessibilityLiveRegion="polite" style={form.error}>{error}</Text>}
  </View>;
  return <View style={{gap: 8}}>
    <Text style={form.label}>Profile photo</Text>
    {!!value && <Image accessibilityLabel="Profile photo preview" source={{uri: value}} style={{width: 96, height: 96, borderRadius: 48}}/>}
    <View style={form.row}>
      <Action title={value ? 'Change photo' : 'Choose photo'} disabled={picking} onPress={choose}/>
      {!!value && <Action title="Remove photo" disabled={picking} onPress={() => {setError(''); onChange('');}}/>}
    </View>
    {!!error && <Text accessibilityLiveRegion="polite" style={form.error}>{error}</Text>}
  </View>;
}
