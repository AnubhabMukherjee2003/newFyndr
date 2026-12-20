// @refresh reset
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Alert,Image,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import LinearGradient from 'react-native-linear-gradient';
import type {Asset} from 'react-native-image-picker';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import {pickIntroVideo,saveIntroVideo} from '../services/introVideo';
import IntroVideoPlayer,{videoTime} from '../components/IntroVideoPlayer';
import {Spinner} from '../components/MatchingForm';
import AuthHeader from '../components/AuthHeader';
import Screen from '../components/Screen';

const STATIC_IMAGE=require('../assets/images/static-face.png');

export default function RecordIntroVideoScreen({navigation,route}:NativeStackScreenProps<RootStackParamList,'RecordIntroVideoScreen'>) {
  const {width}=useWindowDimensions();
  const frameWidth=Math.round(width*.8);
  const frameHeight=Math.round(frameWidth*1.4);
  const [recordedVideo,setRecordedVideo]=useState<Asset|null>(null);
  const [busy,setBusy]=useState(false);
  const [saving,setSaving]=useState(false);
  const locked=useRef(false);
  const openedLibrary=useRef(false);

  const videoAction=useCallback(async(work:()=>Promise<void>)=>{
    if(locked.current)return;
    locked.current=true;setBusy(true);
    try{await work();}
    catch(e){Alert.alert('Intro video',e instanceof Error?e.message:'Please try again.');}
    finally{locked.current=false;setBusy(false);}
  },[]);

  const pickVideo=useCallback((record:boolean)=>videoAction(async()=>{
    const video=await pickIntroVideo(record);
    if(video)setRecordedVideo(video);
  }),[videoAction]);

  useEffect(()=>{
    if(!route.params?.pickFromLibrary||openedLibrary.current)return;
    const frame=requestAnimationFrame(()=>{
      if(openedLibrary.current)return;
      openedLibrary.current=true;
      void pickVideo(false);
    });
    return()=>cancelAnimationFrame(frame);
  },[route.params?.pickFromLibrary,pickVideo]);

  function discard(){
    Alert.alert('Delete Video','Are you sure you want to delete this video and record again?',[
      {text:'Cancel',style:'cancel'},
      {text:'Delete',style:'destructive',onPress:()=>setRecordedVideo(null)},
    ]);
  }

  function save(){
    void videoAction(async()=>{
      if(!recordedVideo)return;
      setSaving(true);
      try{
        await saveIntroVideo(recordedVideo);
        if(navigation.isFocused())navigation.replace('SavedIntroVideoScreen',{personId:'me'});
      }finally{setSaving(false);}
    });
  }

  return <Screen scroll contentContainerStyle={s.page}>
    <AuthHeader showBack/>
    <Text accessibilityRole="header" style={s.title}>Record Your Introduction</Text>
    <Text style={s.description}>Briefly explain what you're building or the role you're looking for, your background, and your level of commitment.</Text>

    {recordedVideo?.uri ?
      <View style={[s.previewWrap,{width:frameWidth}]}>
        <IntroVideoPlayer key={recordedVideo.uri} uri={recordedVideo.uri} videoHeight={frameHeight}/>
      </View> :
      <View style={[s.guide,{width:frameWidth,height:frameHeight}]}>
        <Image source={STATIC_IMAGE} style={StyleSheet.absoluteFillObject} resizeMode="cover"/>
        <View pointerEvents="none" style={[s.vertical,{left:frameWidth/2-1}]}/>
        <View pointerEvents="none" style={[s.horizontal,{top:frameHeight/2-1}]}/>
        {[{left:0,top:0},{right:0,top:0},{left:0,bottom:0},{right:0,bottom:0}].map((corner,index)=>
          <View pointerEvents="none" style={[s.corner,corner]} key={index}/>)}
        <View style={s.note}>
          <Icon name="microphone-outline" size={20} color="#FFD477"/>
          <Text style={s.noteText}><Text style={{fontWeight:'bold',color:'#FFD477'}}>Note: </Text>Look at the camera, speak naturally, and keep it under 30 seconds.</Text>
        </View>
      </View>}

    <Text style={s.timer}>{recordedVideo
      ? (recordedVideo.duration?videoTime(recordedVideo.duration)+' · Preview ready':'Preview ready')
      : '00:00 / 00:30'}</Text>

    <View style={s.actions}>
      <Pressable accessibilityRole="button" accessibilityLabel={recordedVideo?'Record again':'Record intro video'}
        disabled={busy} onPress={()=>{void pickVideo(true);}} style={({pressed})=>[s.record,recordedVideo&&s.recordAgain,(pressed||busy)&&s.dim]}>
        <Icon name={recordedVideo?'refresh':'video'} size={32} color="#FFF"/>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose saved video" disabled={busy}
        onPress={()=>{void pickVideo(false);}} style={({pressed})=>[s.secondary,(pressed||busy)&&s.dim]}>
        <Icon name="folder-image" size={26} color="#F0D9FC"/>
      </Pressable>
      {!!recordedVideo&&<Pressable accessibilityRole="button" accessibilityLabel="Discard recording" disabled={busy}
        onPress={discard} style={({pressed})=>[s.secondary,(pressed||busy)&&s.dim]}>
        <Icon name="delete-outline" size={26} color="#FF7080"/>
      </Pressable>}
    </View>
    {!recordedVideo&&<Text style={s.description}>Tap the camera to record, or select a video from your library.</Text>}

    {!!recordedVideo&&<Pressable accessibilityRole="button" accessibilityLabel="Save intro video" disabled={busy}
        onPress={save} style={({pressed})=>[s.save,(pressed||busy)&&s.dim]}>
      <LinearGradient colors={['#8635B9','#B943D8']} start={{x:0,y:0}} end={{x:1,y:0}} style={s.saveInner}>
        {saving?<Spinner label="Saving intro video"/>:<Icon name="check" size={21} color="#FFF"/>}
        <Text style={s.saveText}>{saving?'Uploading video…':'Use This Video'}</Text>
      </LinearGradient>
    </Pressable>}
  </Screen>;
}

const s=StyleSheet.create({
  page:{paddingBottom:24,gap:8},
  title:{color:'#FFF',fontSize:24,fontFamily:'ZenDots-Regular',textAlign:'center',paddingHorizontal:14},
  description:{color:'#D3CBDC',fontSize:13,lineHeight:19,fontFamily:'Inter-Regular',textAlign:'center',paddingHorizontal:24,marginBottom:6},
  previewWrap:{alignSelf:'center',marginVertical:5},
  guide:{alignSelf:'center',borderRadius:18,borderWidth:3,borderColor:'#3AB6FF',marginVertical:5,overflow:'hidden',backgroundColor:'#242449'},
  vertical:{position:'absolute',top:8,bottom:8,borderLeftWidth:2,borderStyle:'dotted',borderColor:'#50CFFF',opacity:.6},
  horizontal:{position:'absolute',left:8,right:8,borderTopWidth:2,borderStyle:'dotted',borderColor:'#50CFFF',opacity:.6},
  corner:{position:'absolute',width:18,height:18,borderWidth:3,borderRadius:6,borderColor:'#3AB6FF'},
  note:{position:'absolute',left:0,right:0,bottom:0,backgroundColor:'rgba(39,33,54,0.88)',padding:10,flexDirection:'row',alignItems:'center',gap:7},
  noteText:{flex:1,color:'#FFF',fontFamily:'Inter-Regular',fontSize:12,lineHeight:16},
  timer:{fontFamily:'Inter-Bold',color:'#FFF',fontSize:18,textAlign:'center',marginVertical:5},
  actions:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:24,marginVertical:8},
  record:{width:68,height:68,borderRadius:34,backgroundColor:'#D542FF',alignItems:'center',justifyContent:'center',borderWidth:4,borderColor:'#FFF'},
  recordAgain:{backgroundColor:'#35264B',borderColor:'#C495F1'},
  secondary:{width:52,height:52,borderRadius:26,backgroundColor:'#322447',alignItems:'center',justifyContent:'center'},
  dim:{opacity:.65},
  save:{width:'80%',alignSelf:'center',borderRadius:16,overflow:'hidden',marginTop:12},
  saveInner:{minHeight:52,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},
  saveText:{color:'#FFF',fontSize:16,fontFamily:'Inter-Bold'},
});
