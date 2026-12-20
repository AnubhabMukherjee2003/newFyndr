// @refresh reset
import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import {AppState, DeviceEventEmitter, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import api from '../services/api';
import {browseCache} from '../services/browseCache';
import {useCommunityAvailable} from '../services/capabilities';
import {watchChat} from '../services/chatSocket';
import {loadNoticeSnapshot, newUnreadNotices, noticeTitle, type Notice} from '../services/notices';

const Context = createContext({count:0, version:0, matchingVersion:0, refresh:()=>{}});
export const useNotifications = () => useContext(Context);

export default function NotificationCenter({active, peer, viewingInbox, onOpen, children}: {
  active:boolean; peer?:string; viewingInbox:boolean; onOpen:(notice:Notice)=>void; children:React.ReactNode;
}) {
  const community = useCommunityAvailable();
  const enabled = active && community;
  const insets = useSafeAreaInsets();
  const [snapshot,setSnapshot] = useState({count:0, version:0});
  const [matchingVersion,setMatchingVersion] = useState(0);
  const [banner,setBanner] = useState<{notice:Notice; total:number}>();
  const latest = useRef({peer, viewingInbox});
  latest.current = {peer, viewingInbox};
  const trigger = useRef<()=>void>(()=>{});
  const refresh = useCallback(()=>trigger.current(), []);

  useEffect(()=>{
    if (!enabled) {
      setSnapshot({count:0, version:0});
      setMatchingVersion(0);
      setBanner(undefined);
      return;
    }
    let live = true;
    let previous: Notice[] | undefined;
    let signature = '';
    async function load() {
      try {
        const {items,count} = await loadNoticeSnapshot();
        if (!live) return;
        const incoming = newUnreadNotices(items, previous).filter(notice =>
          !(notice.kind === 'message' && notice.actorId === latest.current.peer));
        previous = items;
        const nextSignature = count + ':' + items.map(item=>item.id+':'+(item.readAt || '')).join(',');
        if (signature !== nextSignature) {
          signature = nextSignature;
          setSnapshot(old=>({count,version:old.version+1}));
        }
        if (incoming.length && !latest.current.viewingInbox &&
            AppState.currentState !== 'background' && AppState.currentState !== 'inactive') {
          setBanner({notice:incoming[0],total:incoming.length});
        }
      } catch { /* Keep the last count until we can reconcile with the server. */ }
    }
    const stop = watchChat(load, undefined, true, peerId=>{
      browseCache.invalidate('feed','matches','entitlements','person/'+peerId);
      if (live) setMatchingVersion(version=>version+1);
    });
    trigger.current = () => {void stop.refresh();};
    const push = DeviceEventEmitter.addListener('MatchPushChanged', () => {void stop.refresh();});
    return ()=>{
      live = false;
      trigger.current = ()=>{};
      push.remove();
      stop();
    };
  }, [enabled]);

  useEffect(()=>{
    if (!banner) return;
    const timer = setTimeout(()=>setBanner(undefined), 5000);
    return ()=>clearTimeout(timer);
  }, [banner]);
  useEffect(()=>{
    if (viewingInbox || (banner?.notice.kind === 'message' && banner.notice.actorId === peer)) setBanner(undefined);
  }, [peer, viewingInbox, banner]);
  useEffect(()=>{
    const sub = AppState.addEventListener('change', state=>{if(state !== 'active') setBanner(undefined);});
    return ()=>sub.remove();
  }, []);
  const value = useMemo(()=>({...snapshot,matchingVersion,refresh}),[snapshot,matchingVersion,refresh]);
  function open() {
    if (!banner) return;
    const notice = banner.notice;
    setBanner(undefined);
    if (notice.kind === 'message' && notice.available && notice.actorId) {
      void api.request('/api/community/notices/read',{method:'POST',body:JSON.stringify({ids:[notice.id]})})
        .then(refresh).catch(()=>{});
    }
    onOpen(notice);
  }
  return <Context.Provider value={value}>
    <View style={s.root}>
      {children}
      {enabled && banner && <View style={[s.banner,{top:insets.top+8}]}>
        <Pressable style={s.body} accessibilityRole="button" accessibilityLiveRegion="polite" onPress={open}>
          <View style={s.icon}><Icon name={banner.notice.kind==='message'?'chat':'bell-ring-outline'} size={23} color="#F8D5FF"/></View>
          <View style={s.copy}>
            <Text style={s.title}>{banner.total>1?banner.total+' new notifications':banner.notice.kind==='message'?'New message':'Match notification'}</Text>
            <Text numberOfLines={2} style={s.detail}>{noticeTitle(banner.notice)}</Text>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss notification" onPress={()=>setBanner(undefined)} style={s.close}>
          <Icon name="close" color="#CDB9D5" size={21}/>
        </Pressable>
      </View>}
    </View>
  </Context.Provider>;
}
const s = StyleSheet.create({
  root:{flex:1},
  banner:{position:'absolute',left:12,right:12,borderRadius:17,backgroundColor:'#2B203B',borderWidth:1,borderColor:'#755085',
    flexDirection:'row',alignItems:'center',elevation:10,zIndex:20,padding:9,shadowColor:'#000',shadowOpacity:0.35,shadowRadius:12},
  body:{flex:1,flexDirection:'row',alignItems:'center',gap:10,minHeight:48},
  icon:{width:42,height:42,borderRadius:14,backgroundColor:'#63316C',alignItems:'center',justifyContent:'center'},
  copy:{flex:1,gap:4},title:{color:'white',fontFamily:'Inter-Bold',fontSize:14},
  detail:{color:'#DFD2E7',fontSize:13,lineHeight:18},close:{width:40,height:44,alignItems:'center',justifyContent:'center'},
});
