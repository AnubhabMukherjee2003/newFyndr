import React,{useCallback,useState} from 'react';
import {StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import Screen from '../components/Screen';
import {ToolButton} from '../components/BrowseControls';
import {Action,Spinner,form} from '../components/MatchingForm';
import IntroVideoPlayer from '../components/IntroVideoPlayer';
import {getSavedIntroVideo,type SavedIntroVideo} from '../services/introVideo';
import {message} from '../services/matching';

export default function SavedIntroVideoScreen({navigation,route}:NativeStackScreenProps<RootStackParamList,'SavedIntroVideoScreen'>) {
  const owner=route.params?.personId??'me';
  const mine=owner==='me';
  const {width,height}=useWindowDimensions();
  const [video,setVideo]=useState<SavedIntroVideo|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  const retry=()=>setRevision(value=>value+1);

  useFocusEffect(useCallback(()=>{
    let live=true;
    setLoading(true);setError('');setVideo(null);
    getSavedIntroVideo(owner).then(asset=>{if(live)setVideo(asset);})
      .catch(e=>{if(live)setError(message(e));})
      .finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[owner,revision]));

  return <Screen scroll contentContainerStyle={s.page}>
    <View style={s.header}>
      <ToolButton icon="arrow-left" label="Back" onPress={()=>navigation.goBack()}/>
      <Text accessibilityRole="header" style={[form.title,s.title]}>Introduction video</Text>
      <View style={{width:48}}/>
    </View>
    {loading ? <View style={s.empty}><Spinner label="Loading introduction video"/></View> :
      error ? <View style={s.empty}><Text style={form.error}>{error}</Text><Action title="Try again" onPress={retry}/></View> :
      video ? <>
        <IntroVideoPlayer key={video.uri} uri={video.uri} videoHeight={Math.max(230,Math.min(height*.56,width*1.15))} onRetry={retry}/>
        <Text style={s.filename}>{video.filename}</Text>
      </> : <View style={s.empty}>
        <Text style={form.title}>No introduction video yet</Text>
        <Text style={form.body}>{mine?'Record or choose a video to introduce yourself.':'This member hasn’t shared an introduction.'}</Text>
      </View>}
    {mine&&!loading&&<View style={{gap:10}}>
      <Action title={video?'Record a new introduction':'Record introduction'} onPress={()=>navigation.replace('RecordIntroVideoScreen')}/>
      <Action title="Choose saved video" onPress={()=>navigation.replace('RecordIntroVideoScreen',{pickFromLibrary:true})}/>
    </View>}
  </Screen>;
}
const s=StyleSheet.create({
  page:{paddingHorizontal:18,paddingTop:8,paddingBottom:26,gap:16},
  header:{flexDirection:'row',alignItems:'center'},
  title:{flex:1,textAlign:'center',fontSize:19},
  filename:{color:'#C8BAD4',fontFamily:'Inter-Regular',fontSize:12,textAlign:'center'},
  empty:{alignItems:'center',justifyContent:'center',gap:14,minHeight:200},
});
