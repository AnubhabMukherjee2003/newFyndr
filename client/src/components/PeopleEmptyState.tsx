import React from 'react';
import {Image,StyleSheet,Text,View} from 'react-native';
import {Action,form} from './MatchingForm';

export default function PeopleEmptyState({title,description,actionLabel,onAction}:{
  title:string;description:string;actionLabel?:string;onAction?:()=>void;
}) {
  return <View style={styles.empty}>
    <Image accessible={false} source={require('../assets/images/discover-compass.png')} resizeMode="contain" style={styles.illustration}/>
    <Text accessibilityRole="header" style={[form.title,styles.center]}>{title}</Text>
    <Text style={[form.body,styles.center]}>{description}</Text>
    {actionLabel&&onAction&&<View style={styles.action}><Action title={actionLabel} onPress={onAction}/></View>}
  </View>;
}

const styles=StyleSheet.create({
  empty:{flex:1,minHeight:280,gap:10,alignItems:'center',justifyContent:'center',paddingHorizontal:18},
  illustration:{width:136,height:136},
  center:{textAlign:'center'},
  action:{width:'100%',maxWidth:250,marginTop:6},
});
