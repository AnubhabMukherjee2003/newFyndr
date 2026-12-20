import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import {ToolButton} from '../components/BrowseControls';
import {Action,Spinner,form} from '../components/MatchingForm';
import Screen from '../components/Screen';
import RichContent from '../components/RichContent';
import {content,type ContentPage,type Faq} from '../services/content';
import {browseCache} from '../services/browseCache';
import {message} from '../services/matching';

const titles={faq:'Frequently asked questions',terms:'Terms of Service',privacy:'Privacy Policy'};

export default function ContentScreen({navigation,route}:NativeStackScreenProps<RootStackParamList,'ContentScreen'>) {
  const kind=route.params.kind;
  const [page,setPage]=useState<ContentPage|null>(null);
  const [faqs,setFaqs]=useState<Faq[]|null>(null);
  const [expanded,setExpanded]=useState<number>();
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let live=true;
    setPage(kind==='faq'?null:browseCache.peek<ContentPage>('cms/'+kind)??null);
    setFaqs(kind==='faq'?browseCache.peek<Faq[]>('cms/faq')??null:null);
    setExpanded(undefined);setBusy(true);setError('');
    async function load() {
      try {
        if(kind==='faq') {
          const rows=await content.faqs(true);
          if(live)setFaqs(rows);
        } else {
          const record=await content.page(kind,true);
          if(live)setPage(record);
        }
      } catch(e) {if(live)setError(message(e));}
      finally {if(live)setBusy(false);}
    }
    void load();
    return ()=>{live=false;};
  },[kind,revision]);

  return <Screen scroll contentContainerStyle={s.page}>
    <View style={s.header}><ToolButton icon="chevron-left" label="Back" onPress={()=>navigation.goBack()}/>
      <Text accessibilityRole="header" style={s.title}>{titles[kind]}</Text>
    </View>
    {busy && !page && !faqs && <Spinner label="Loading content…"/>}
    {!!error && <View style={s.section}>
      <Text style={form.error}>{error}</Text><Action title="Try again" disabled={busy} onPress={()=>setRevision(n=>n+1)}/>
    </View>}
    {kind==='faq' && faqs && (
      faqs.length ? <View style={s.faqs}>{faqs.map(row=>{
        const open=expanded===row.id;
        return <View key={row.id} style={s.section}>
          <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setExpanded(open?undefined:row.id)} style={s.question}>
            <Text style={s.questionText}>{row.question}</Text><Icon name={open?'chevron-up':'chevron-down'} size={22} color="#D7AAFF"/>
          </Pressable>
          {open && <RichContent plain={row.answer} document={row.richContent} selectable style={s.answer}/>}
        </View>;
      })}</View> : <Text style={form.body}>FAQs will appear here when published.</Text>
    )}
    {kind!=='faq' && page && (
      page.content.trim() ? <View style={s.policy}>
        <Text style={s.updated}>Updated {new Date(page.updatedAt).toLocaleDateString()}</Text>
        <RichContent plain={page.content} document={page.richContent} selectable style={s.body}/>
      </View> : <Text style={form.body}>This policy has not been published yet.</Text>
    )}
  </Screen>;
}

const s=StyleSheet.create({
  page:{paddingHorizontal:20,paddingVertical:12,gap:16},
  header:{flexDirection:'row',alignItems:'center',gap:12,paddingBottom:6},
  title:{flex:1,color:'#FFF',fontFamily:'ZenDots-Regular',fontSize:21,lineHeight:28},
  section:{backgroundColor:'#211B32',borderRadius:14,borderWidth:1,borderColor:'#453957',padding:14,gap:12},
  faqs:{gap:10},
  question:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,minHeight:42},
  questionText:{flex:1,fontFamily:'Inter-Medium',fontSize:16,color:'#F6F0FA',lineHeight:23},
  answer:{fontSize:15,lineHeight:23,color:'#D6CDDF',fontFamily:'Inter-Regular',paddingBottom:4},
  policy:{gap:14,paddingHorizontal:2},
  updated:{color:'#AD9FBC',fontSize:12,fontFamily:'Inter-Medium'},
  body:{fontFamily:'Inter-Regular',fontSize:15,lineHeight:25,color:'#EDE5F2'},
});
