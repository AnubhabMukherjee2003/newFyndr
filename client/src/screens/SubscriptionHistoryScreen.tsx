// @refresh reset
import React,{useCallback,useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {payments,PaymentPage} from '../services/payments';
import {useMembership,Membership,Grant} from '../services/membership';
import api from '../services/api';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import Screen from '../components/Screen';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../navigation/types';



export default function SubscriptionHistoryScreen({ navigation }:NativeStackScreenProps<RootStackParamList,'SubscriptionHistoryScreen'>) {
  const {data,loading,error,refresh}=useMembership();
  const [paymentPage,setPaymentPage]=useState<PaymentPage|null>(null);
  const [paymentError,setPaymentError]=useState(false);
  const [paymentBusy,setPaymentBusy]=useState(false);
  const [paymentRevision,setPaymentRevision]=useState(0);
  useFocusEffect(useCallback(()=>{
    let live=true;
    setPaymentError(false);setPaymentBusy(true);
    payments.list().then(result=>{if(live)setPaymentPage(result);})
      .catch(()=>{if(live)setPaymentError(true);}).finally(()=>{if(live)setPaymentBusy(false);});
    return()=>{live=false;};
  },[paymentRevision]));
  async function morePayments(){
    if(!paymentPage?.nextPage||paymentBusy)return;
    setPaymentBusy(true);setPaymentError(false);
    try{const next=await payments.list(paymentPage.nextPage);setPaymentPage(current=>current?{...next,items:[...current.items,...next.items]}:next);}
    catch{setPaymentError(true);}finally{setPaymentBusy(false);}
  }
  const [extra,setExtra]=useState<{source:Membership;history:Grant[];nextPage:number|null}|null>(null);
  const [moreBusy,setMoreBusy]=useState(false);
  const [moreError,setMoreError]=useState(false);
  const additional=extra?.source===data?extra:null;
  const next=additional?additional.nextPage:data?.nextPage;
  const loadMore=async()=>{
    if(!data||!next||moreBusy)return;
    setMoreBusy(true);setMoreError(false);
    try{
      const result=await api.request<Membership>('/api/catalog/membership?page='+next);
      setExtra({source:data,history:[...(additional?.history??[]),...result.history],nextPage:result.nextPage});
    }catch{setMoreError(true);}finally{setMoreBusy(false);}
  };
  return (
    <Screen scroll>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity accessibilityLabel="Back" accessibilityRole="button" onPress={() => navigation.goBack()}>
              <Icon
                name="chevron-left"
                size={28}
                color="#FFFFFF"
              />
            </TouchableOpacity>
            <View style={{ alignItems: 'center', justifyContent: 'center', flex: 1, paddingLeft: 28 }}>
              <Text style={styles.titleCenter}>SUBSCRIPTION</Text>
              <Text style={styles.titleCenter}>HISTORY</Text>
            </View>
            <View style={{ width: 28 }} />
          </View>
          <View style={styles.divider} />

          {loading ? <ActivityIndicator color="#C58AFE" accessibilityLabel="Loading membership"/> :
            error ? <TouchableOpacity onPress={()=>void refresh()} accessibilityRole="button"><Text style={styles.preview}>Couldn’t load membership. Tap to retry.</Text></TouchableOpacity> :
            data && <>
              <View style={styles.card}>
                <Text style={styles.planLabel}>CURRENT PLAN</Text>
                <Text style={styles.planName}>{data.current.plan.name}</Text>
                <Text style={styles.infoValue}>Started {new Date(data.current.startsAt??data.memberSince).toLocaleString()}</Text>
                <Text style={styles.infoValue}>{data.current.expiresAt?'Expires '+new Date(data.current.expiresAt).toLocaleString():'No expiry'}</Text>
                <TouchableOpacity onPress={()=>navigation.navigate('PlansScreen')} accessibilityRole="button">
                  <Text style={styles.manageText}>View membership plans</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.sectionTitle}>Membership history</Text>
              {[...data.history,...(additional?.history??[])].map(g=><View key={g.id} style={styles.card}>
                <Text style={styles.planLabel}>{g.status.toUpperCase()}</Text>
                <Text style={styles.planName}>{g.planName}</Text>
                <Text style={styles.infoValue}>From {new Date(g.startsAt).toLocaleString()}</Text>
                <Text style={styles.infoValue}>{g.status==='ended'&&g.endedAt?'Ended '+new Date(g.endedAt).toLocaleString():g.expiresAt?'Expires '+new Date(g.expiresAt).toLocaleString():'No expiry'}</Text>
              </View>)}
              {data.history.length===0 && <View style={styles.card}><Text style={styles.infoValue}>{data.current.plan.name} membership since {new Date(data.current.startsAt??data.memberSince).toLocaleDateString()}</Text></View>}
              {next ? <TouchableOpacity disabled={moreBusy} onPress={loadMore} accessibilityRole="button"><Text style={styles.preview}>{moreBusy?'Loading…':moreError?'Couldn’t load more. Retry':'Load more'}</Text></TouchableOpacity> : null}
              <Text style={styles.sectionTitle}>Payment history</Text>
              {paymentBusy&&!paymentPage && <ActivityIndicator color="#C58AFE"/>}
              {!!paymentError&&!paymentPage && <TouchableOpacity accessibilityRole="button" onPress={()=>setPaymentRevision(n=>n+1)}><Text style={styles.preview}>Couldn’t load payments. Tap to retry.</Text></TouchableOpacity>}
              {paymentPage?.items.map(payment=><View key={payment.id} style={styles.card}>
                <Text style={styles.planLabel}>{payment.status.toUpperCase()}</Text>
                <Text style={styles.planName}>{payment.planName}</Text>
                <Text style={styles.infoValue}>₹{(payment.amountPaise/100).toLocaleString('en-IN')}</Text>
                <Text style={styles.infoValue}>{new Date(payment.paidAt??payment.createdAt).toLocaleString()}</Text>
                {payment.providerPaymentId && <Text style={styles.infoLabel}>Payment reference {payment.providerPaymentId}</Text>}
                {payment.status==='pending' && <TouchableOpacity accessibilityRole="button" onPress={()=>navigation.navigate('PlansScreen')}><Text style={styles.manageText}>Check payment</Text></TouchableOpacity>}
              </View>)}
              {paymentPage?.items.length===0 && <View style={styles.card}><Text style={styles.infoValue}>No payment records yet.</Text></View>}
              {!!paymentPage?.nextPage && <TouchableOpacity accessibilityRole="button" disabled={paymentBusy} onPress={morePayments}><Text style={styles.preview}>{paymentBusy?'Loading…':paymentError?'Couldn’t load more payments. Retry':'Load more payments'}</Text></TouchableOpacity>}
            </>}
        </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview:{color:'#E8AFDD',fontSize:14,textAlign:'center',marginBottom:16},
  container: {
    flex: 1,
    paddingTop: 34,
    paddingHorizontal: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 8,
  },
  title: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 24,
    textAlign: 'center',
    letterSpacing: 1,
    lineHeight: 30,
    marginLeft: -28, // To visually center title between arrow and placeholder
  },
  titleCenter: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 24,
    textAlign: 'center',
    letterSpacing: 1,
    lineHeight: 30,
  },
  divider: {
    width: '94%',
    height: 1,
    backgroundColor: '#33275D',
    alignSelf: 'center',
    marginVertical: 16,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
    marginLeft: 26,
    marginTop: 0,
  },
  currentPlanBadge: {
    backgroundColor: '#7B21D8',
    paddingHorizontal: 22,
    paddingVertical: 7,
    borderRadius: 18,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    elevation: 4,
    position: 'absolute',
    top: -12,
    left: 18,
  },
  currentPlanBadgeText: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 15,
  },
  activeStatus: {
    color: '#33DD59',
    fontFamily: 'Inter-Medium',
    fontSize: 15,
    marginLeft: 4,

  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#33DD59',
    marginRight: 6,
  },
  card: {
    backgroundColor: 'rgba(34,20,60,0.93)',
    borderRadius: 18,
    marginHorizontal: 18,
    marginVertical: 10,
    padding: 18,
    shadowColor: '#000',
    elevation: 6,
  },
  planLabel: {
    color: '#CFC5E5',
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    marginBottom: 1,
    marginTop: 15,
  },
  planName: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 17,
    marginBottom: 6,
  },
  infoLabel: {
    color: '#8A80A3',
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    marginBottom: 1,
  },
  infoValue: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 15,
    marginBottom: 3,
  },
  manageText: {
    color: '#B44BFF',
    fontFamily: 'Inter-Bold',
    fontSize: 15,
    marginTop: 7,
  },
  paidBadge: {
    backgroundColor: '#19DE76',
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 4,
    alignSelf: 'flex-end',
    marginTop: 1,
  },
  paidText: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 12,
  },
  sectionTitle: {
    color: '#fff',
    fontFamily: 'Inter-Medium',
    fontSize: 16,
    marginTop: 8,
    marginBottom: 0,
    marginLeft: 26,
  },
  downloadInvoice: {
    color: '#CB43FF',
    fontFamily: 'ZenDots-Regular',
    fontSize: 14,
    marginTop: 5,
    textDecorationLine: 'underline',
  },
});
