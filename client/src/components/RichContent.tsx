import React from 'react';
import {StyleSheet,Text,View,type StyleProp,type TextStyle} from 'react-native';

export type RichNode={
  type:string;
  text?:string;
  marks?:{type:string}[];
  attrs?:{level?:number;start?:number};
  content?:RichNode[];
};

type Props={plain:string;document?:RichNode;style?:StyleProp<TextStyle>;selectable?:boolean;compact?:boolean};

function inline(node:RichNode,index:number):React.ReactNode {
  if(node.type==='hardBreak')return '\n';
  const marks=new Set(node.marks?.map(mark=>mark.type));
  const bold=marks.has('bold'),italic=marks.has('italic');
  const underline=marks.has('underline'),strike=marks.has('strike');
  const decoration=underline&&strike?'underline line-through':underline?'underline':strike?'line-through':'none';
  const style:TextStyle={
    ...(bold?{fontFamily:'Inter-Bold',fontWeight:'bold'}:{}),
    ...(italic?{fontStyle:'italic',...(!bold?{fontFamily:'Inter_28pt-Italic'}:{})}:{}),
    ...(decoration!=='none'?{textDecorationLine:decoration}:{}),
  };
  return <Text key={index} style={style}>{node.text??''}</Text>;
}

export default function RichContent({plain,document,style,selectable,compact}:Props) {
  if(document?.type!=='doc'||!document.content?.length)return <Text selectable={selectable} style={style}>{plain}</Text>;
  const baseSize=StyleSheet.flatten(style)?.fontSize??15;
  function block(node:RichNode,key:number):React.ReactNode {
    if(node.type==='paragraph'||node.type==='heading'){
      const heading=node.type==='heading';
      const headingSize=baseSize+(node.attrs?.level===1?7:node.attrs?.level===2?5:3);
      return <Text key={key} selectable={selectable} accessibilityRole={heading?'header':undefined}
        style={[style,heading&&{fontFamily:'Inter-Bold',fontWeight:'bold',fontSize:headingSize,lineHeight:headingSize*1.35}]}>
        {node.content?.length?node.content.map(inline):' '}
      </Text>;
    }
    if(node.type==='bulletList'||node.type==='orderedList'){
      return <View key={key} style={s.list}>
        {node.content?.map((item,index)=><View key={index} style={s.listRow}>
          <Text style={style}>{node.type==='bulletList'?'•':(node.attrs?.start??1)+index+'.'}</Text>
          <View style={s.listItem}>{item.content?.map(block)}</View>
        </View>)}
      </View>;
    }
    return null;
  }
  return <View style={[s.document,compact&&s.compact]}>{document.content.map(block)}</View>;
}

const s=StyleSheet.create({
  document:{gap:10,width:'100%'},
  compact:{gap:3},
  list:{gap:5},
  listRow:{flexDirection:'row',gap:9,alignItems:'flex-start'},
  listItem:{flex:1,gap:5,minWidth:0},
});
