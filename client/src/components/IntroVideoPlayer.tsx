import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,AppState,NativeModules,Pressable,StyleSheet,Text,UIManager,View,type StyleProp,type ViewStyle} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type {VideoRef} from 'react-native-video';

export function videoTime(seconds:number) {
  const safe=Number.isFinite(seconds)?Math.max(0,Math.floor(seconds)):0;
  return Math.floor(safe/60).toString().padStart(2,'0')+':'+(safe%60).toString().padStart(2,'0');
}

export default function IntroVideoPlayer({uri,videoHeight=280,onRetry,style}:{
  uri:string;videoHeight?:number;onRetry?:()=>void;style?:StyleProp<ViewStyle>;
}) {
  const focused=useIsFocused();
  const player=useRef<VideoRef>(null);
  // The existing development installation can still open other screens before
  // the video player's native library is linked into the next installation.
  const Video=useMemo(()=>{
    if(!NativeModules.VideoManager && !UIManager.getViewManagerConfig?.('RCTVideo'))return null;
    return require('react-native-video').default as typeof import('react-native-video').default;
  },[]);
  const source=useMemo(()=>({uri}),[uri]);
  const [playing,setPlaying]=useState(false);
  const [ready,setReady]=useState(false);
  const [buffering,setBuffering]=useState(false);
  const [error,setError]=useState(false);
  const [muted,setMuted]=useState(false);
  const [duration,setDuration]=useState(0);
  const [position,setPosition]=useState(0);
  const [trackWidth,setTrackWidth]=useState(0);
  const [attempt,setAttempt]=useState(0);
  const ended=duration>0 && position>=duration-0.1;

  useEffect(()=>{
    setPlaying(false);setReady(false);setBuffering(false);setError(false);setPosition(0);setDuration(0);
  },[uri,attempt]);
  useEffect(()=>{if(!focused)setPlaying(false);},[focused]);
  useEffect(()=>{
    const subscription=AppState.addEventListener('change',state=>{if(state!=='active')setPlaying(false);});
    return()=>subscription.remove();
  },[]);

  const seek=useCallback((time:number)=>{
    if(!ready||!duration)return;
    const target=Math.max(0,Math.min(duration,time));
    player.current?.seek(target);
    setPosition(target);
  },[ready,duration]);

  function toggle(){
    if(!ready||error)return;
    if(!playing&&ended)seek(0);
    setPlaying(value=>!value);
  }
  function retry(){
    if(onRetry)onRetry();
    else setAttempt(value=>value+1);
  }

  return <View style={[s.container,style]}>
    <View style={[s.frame,{height:videoHeight}]}>
      {Video && <Video ref={player} key={attempt} source={source} style={StyleSheet.absoluteFill}
        resizeMode="contain" controls={false} paused={!playing||!focused} muted={muted}
        playInBackground={false} playWhenInactive={false}
        onLoadStart={()=>{setReady(false);setBuffering(true);}}
        onLoad={info=>{setDuration(info.duration);setReady(true);setBuffering(false);}}
        onProgress={info=>setPosition(info.currentTime)}
        onBuffer={info=>setBuffering(info.isBuffering)}
        onEnd={()=>{setPlaying(false);setPosition(duration);}}
        onError={()=>{setError(true);setPlaying(false);setBuffering(false);setReady(false);}}/>}
      {!Video ? <View style={s.overlay}>
        <Icon name="video-off-outline" size={36} color="#CDB3E9"/>
        <Text style={s.message}>Update Match to enable in-app video playback.</Text>
      </View> : error ? <View style={s.overlay}>
        <Icon name="alert-circle-outline" size={36} color="#E2B3E8"/>
        <Text style={s.message}>Couldn’t play this video.</Text>
        <Pressable onPress={retry} accessibilityRole="button" accessibilityLabel="Retry video playback" style={s.retry}>
          <Text style={s.retryText}>Try again</Text>
        </Pressable>
      </View> : !ready||buffering ? <View pointerEvents="none" style={s.overlay}>
        <ActivityIndicator size="large" color="#D5ACFA" accessibilityLabel="Loading introduction video"/>
      </View> : !playing ?
        <Pressable style={s.overlay} accessibilityRole="button" accessibilityLabel={ended?'Replay introduction':'Play introduction'} onPress={toggle}>
          <View style={s.playCircle}><Icon name={ended?'replay':'play'} size={34} color="#FFF"/></View>
        </Pressable> : null}
    </View>
    {Video&&ready&&!error&&<View style={s.controls}>
      <Pressable accessibilityRole="button" accessibilityLabel={playing?'Pause video':ended?'Replay video':'Play video'} onPress={toggle} style={s.control}>
        <Icon name={playing?'pause':ended?'replay':'play'} size={23} color="#FFF"/>
      </Pressable>
      <Text style={s.time}>{videoTime(position)}</Text>
      <Pressable accessibilityRole="adjustable" accessibilityLabel="Video progress"
        accessibilityValue={{min:0,max:Math.round(duration),now:Math.round(Math.min(position,duration))}}
        accessibilityActions={[{name:'increment',label:'Forward five seconds'},{name:'decrement',label:'Back five seconds'}]}
        onAccessibilityAction={event=>seek(position+(event.nativeEvent.actionName==='increment'?5:-5))}
        onLayout={event=>setTrackWidth(event.nativeEvent.layout.width)}
        onPress={event=>{if(trackWidth)seek(event.nativeEvent.locationX/trackWidth*duration);}} style={s.trackTouch}>
        <View pointerEvents="none" style={s.track}>
          <View style={[s.progress,{width:`${duration?Math.min(100,position/duration*100):0}%`}]}/>
        </View>
      </Pressable>
      <Text style={s.time}>{videoTime(duration)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={muted?'Unmute video':'Mute video'} onPress={()=>setMuted(value=>!value)} style={s.control}>
        <Icon name={muted?'volume-off':'volume-high'} size={21} color="#E9DAF5"/>
      </Pressable>
    </View>}
  </View>;
}

const s=StyleSheet.create({
  container:{backgroundColor:'#171225',borderRadius:16,overflow:'hidden',borderColor:'#49375E',borderWidth:1},
  frame:{backgroundColor:'#100C1B',width:'100%',overflow:'hidden'},
  overlay:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',gap:12,padding:18,backgroundColor:'rgba(13,9,22,0.28)'},
  playCircle:{width:64,height:64,borderRadius:32,alignItems:'center',justifyContent:'center',backgroundColor:'#9250C8'},
  message:{fontFamily:'Inter-Medium',fontSize:13,color:'#F1E5F4',textAlign:'center'},
  retry:{paddingHorizontal:16,paddingVertical:10,borderRadius:12,backgroundColor:'#6B378F'},
  retryText:{fontFamily:'Inter-Bold',fontSize:13,color:'#FFF'},
  controls:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:6,minHeight:52,backgroundColor:'#242039'},
  control:{minWidth:40,minHeight:44,alignItems:'center',justifyContent:'center'},
  time:{fontFamily:'Inter-Medium',fontSize:11,color:'#EBE2F0'},
  trackTouch:{flex:1,minHeight:44,justifyContent:'center'},
  track:{height:5,borderRadius:4,backgroundColor:'#554665',overflow:'hidden'},
  progress:{height:5,borderRadius:4,backgroundColor:'#CF9BF0'},
});
