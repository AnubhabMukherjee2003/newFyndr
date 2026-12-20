// @refresh reset
import React, {useState} from 'react';
import PremiumModal from './PremiumModal';
import {useNotifications} from './NotificationCenter';
import {noticeBadge} from '../services/notices';
import { Image, View, TouchableOpacity, StyleSheet, ViewStyle, Text } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';
import {isActivePaidMembership,useMembership} from '../services/membership';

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
  const {count} = useNotifications();
  const badge = noticeBadge(count);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [preview,setPreview] = useState(false);
  const {data,error}=useMembership(true);
  const current=data?.current;
  const plan=current?.plan;
  const activePaid=!!plan && !error && isActivePaidMembership(data);
  const label=activePaid?plan.name:plan&&!error?'Explore plans':'Plans';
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
        <TouchableOpacity accessibilityRole="button"
          accessibilityLabel={activePaid?'Manage '+plan.name+' membership':'Explore membership plans'}
          style={styles.planTarget} onPress={()=>activePaid?navigation.navigate('PlansScreen'):setPreview(true)}>
          <View style={[styles.planBadge,activePaid?styles.paidBadge:styles.upgradeBadge]}>
            <Icon name={activePaid?'crown':'creation'} size={13} color={activePaid?'#FFCB75':'#D6A9F2'}/>
            <Text numberOfLines={1} style={[styles.planText,activePaid?styles.paidText:styles.upgradeText]}>{activePaid?label.toUpperCase():label}</Text>
          </View>
        </TouchableOpacity>
      </View>
      <View style={styles.leftRow}>{children}
      {onBellPress && (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={badge ? "Notifications, " + badge + " unread" : "Notifications"} onPress={onBellPress} style={styles.bellContainer}>
          <Icon name="bell-outline" size={30} color="#fff" />
          {!!badge && <View style={styles.bellBadge}><Text style={styles.bellBadgeText}>{badge}</Text></View>}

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
  planTarget:{minHeight:44,justifyContent:'center',paddingHorizontal:5},
  planBadge:{flexDirection:'row',alignItems:'center',gap:4,borderRadius:12,paddingVertical:4,paddingHorizontal:7,maxWidth:100},
  paidBadge:{backgroundColor:'#622068'},
  upgradeBadge:{backgroundColor:'#211B31',borderColor:'#644477',borderWidth:1},
  planText:{fontSize:10,fontFamily:'Inter-Bold',flexShrink:1},
  paidText:{color:'#F8DDF4'},
  upgradeText:{color:'#E0BBF5'},
  bellContainer:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
  bellBadge:{position:'absolute',top:0,right:0,minWidth:18,height:18,paddingHorizontal:4,borderRadius:10,backgroundColor:'#EE4871',
    borderColor:'#171226',borderWidth:1,alignItems:'center',justifyContent:'center'},
  bellBadgeText:{color:'#fff',fontSize:10,fontFamily:'Inter-Bold'},
});
