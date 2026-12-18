import React, {useState} from 'react';
import PremiumModal from './PremiumModal';
import { Image, View, TouchableOpacity, StyleSheet, ViewStyle, Text } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';

interface MainHeaderProps {
  onBellPress?: () => void;
  onBackPress?: () => void;
  showBack?: boolean;
  style?: ViewStyle;
  children?: React.ReactNode;
}

export default function MainHeader({
  onBellPress,
  onBackPress,
  showBack = false,
  style, children,
}: MainHeaderProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [preview,setPreview] = useState(false);
  return (
    <View style={[styles.container, style]}>
      <View style={styles.leftRow}>
        {showBack && (
          <TouchableOpacity
            onPress={onBackPress}
            accessibilityRole="button" accessibilityLabel="Back"
            style={styles.backButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="chevron-left" size={28} color="#fff" />
          </TouchableOpacity>
        )}
        <Image accessible accessibilityRole="header" accessibilityLabel="Match"
          source={require('../assets/images/MATCH - LOGO.png')} style={styles.wordmark} resizeMode="contain"/>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Preview Pro plans"
          style={styles.proTarget} onPress={() => setPreview(true)}>
          <View style={styles.pro}><Icon name="crown" size={12} color="#FFCB75"/><Text style={styles.proText}>PRO</Text></View>
        </TouchableOpacity>
      </View>
      <View style={styles.leftRow}>{children}
      {onBellPress && (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Notifications" onPress={onBellPress} style={styles.bellContainer}>
          <Icon name="bell-outline" size={30} color="#fff" />

        </TouchableOpacity>
      )}</View>
      {preview && <PremiumModal visible onClose={()=>setPreview(false)} onUnlock={()=>{
        setPreview(false);
        navigation.navigate('PlansScreen');
      }}/>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 8,
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    minWidth: 44, minHeight: 44, justifyContent:'center',
  },
  wordmark:{width:112, height:30},
  proTarget:{minHeight:44,justifyContent:'center',paddingHorizontal:5},
  pro:{flexDirection:'row',alignItems:'center',gap:4,borderRadius:10,backgroundColor:'#622068',paddingVertical:3,paddingHorizontal:6},
  proText:{fontSize:10,fontFamily:'Inter-Bold',color:'#F8DDF4'},
  bellContainer:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
});
