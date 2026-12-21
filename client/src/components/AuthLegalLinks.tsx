import React, {useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {content,defaultAuthNotice,type ContentPage} from '../services/content';
import {browseCache} from '../services/browseCache';
import type {ContentKind} from '../services/content';
import RichContent from './RichContent';

export default function AuthLegalLinks({onOpen,disabled}:{
  onOpen:(kind:ContentKind)=>void;disabled?:boolean;
}) {
  const [notice,setNotice]=useState<ContentPage|undefined>(()=>browseCache.peek<ContentPage>('cms/auth-notice'));
  useEffect(()=>{
    let live=true;
    content.page('auth-notice',true).then(page=>{if(live)setNotice(page);}).catch(()=>{});
    return ()=>{live=false;};
  },[]);
  const noticeText = notice?.content.trim();
  return <View style={s.container}>
    {noticeText && noticeText !== defaultAuthNotice ? <RichContent plain={noticeText} document={notice?.richContent} style={s.notice} compact/> : null}
    <View style={s.links}>
      <Pressable accessibilityRole="link" disabled={disabled} onPress={()=>onOpen('terms')} style={s.target}>
        <Text style={s.link}>Terms of Service</Text>
      </Pressable>
      <Text style={s.separator} accessibilityElementsHidden>·</Text>
      <Pressable accessibilityRole="link" disabled={disabled} onPress={()=>onOpen('privacy')} style={s.target}>
        <Text style={s.link}>Privacy Policy</Text>
      </Pressable>
    </View>
  </View>;
}
const s=StyleSheet.create({
  container:{width:'100%',alignItems:'center',marginBottom:4,paddingHorizontal:8},
  notice:{fontSize:12,lineHeight:18,textAlign:'center',fontFamily:'Inter-Regular',color:'#BEB4CA'},
  links:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',alignItems:'center',gap:6},
  target:{minHeight:44,justifyContent:'center',paddingHorizontal:3},
  link:{fontSize:12,fontFamily:'Inter-Medium',color:'#E0B3FC'},
  separator:{color:'#AA9CB8',fontSize:13},
});
