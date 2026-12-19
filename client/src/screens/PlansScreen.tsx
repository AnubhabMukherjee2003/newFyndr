import React, {useCallback, useState} from 'react';
import api from '../services/api';
import {Membership,Plan,useMembership} from '../services/membership';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Screen from '../components/Screen';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';



export default function PlansScreen() {
  const navigation = useNavigation<any>();
  const membership=useMembership();
  const [plans,setPlans] = useState<Plan[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState(false);
  const [retry,setRetry] = useState(0);
  const [selecting,setSelecting] = useState<string|null>(null);
  const [selectionError,setSelectionError] = useState('');
  const selectPlan=(plan:Plan)=>Alert.alert(
    `Select ${plan.name}?`,
    'This plan will activate immediately without payment in this initial version.',
    [{text:'Cancel',style:'cancel'},{text:'Activate plan',onPress:()=>{void activatePlan(plan);}}],
  );
  const activatePlan=async(plan:Plan)=>{
    if(selecting)return;
    setSelecting(plan.id);setSelectionError('');
    try{
      const selected=await api.request<Membership>('/api/catalog/membership/select',{method:'POST',body:JSON.stringify({planId:plan.id})});
      membership.setData(selected);
      await membership.refresh();
      Alert.alert('Plan activated',`${plan.name} is now your current plan. No payment was made.`);
    }catch(e){setSelectionError(e instanceof Error?e.message:'Could not select this plan. Please try again.');}
    finally{setSelecting(null);}
  };
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true); setError(false);
    api.request<Plan[]>('/api/catalog/plans').then(rows=>{if(active)setPlans(rows);})
      .catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[retry]));
  return (
    <Screen>
        {/* Header */}
        <View style={styles.headerWrap}>
          <TouchableOpacity
            style={styles.headerBack}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Icon
              name="chevron-left"
              size={28}
              color="#FFFFFF"
            />
          </TouchableOpacity>
          <Text style={styles.header}>
            Choose The Plan That{'\n'}Matches Your Intent
          </Text>
          <Text style={styles.subHeader}>Plans activate immediately without payment in this initial version.</Text>
        </View>
        {/* Plans */}
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ alignItems: 'center', paddingBottom: 42 }}
        >
          {membership.loading && !membership.data ? <ActivityIndicator color="#C58AFE" accessibilityLabel="Loading membership"/> :
            membership.data ? <>
              <Text style={[styles.planDesc,{marginVertical:10}]}>Current plan: {membership.data.current.plan.name}{membership.data.current.expiresAt ? ' · Expires '+new Date(membership.data.current.expiresAt).toLocaleDateString() : ' · No expiry'}</Text>
              {membership.error && <TouchableOpacity onPress={()=>void membership.refresh()}><Text style={styles.planDesc}>Couldn’t refresh membership. Tap to retry.</Text></TouchableOpacity>}
            </> : membership.error ? <TouchableOpacity onPress={()=>void membership.refresh()}><Text style={styles.planDesc}>Couldn't load membership. Tap to retry.</Text></TouchableOpacity> : null}
          {!!selectionError && <Text accessibilityRole="alert" style={styles.planDesc}>{selectionError}</Text>}
          {loading ? <ActivityIndicator accessibilityLabel="Loading plans" color="#C58AFE"/> :
            error ? <TouchableOpacity accessibilityRole="button" onPress={()=>setRetry(n=>n+1)}><Text style={styles.planDesc}>Couldn’t load plans. Tap to retry.</Text></TouchableOpacity> :
            plans.length ? plans.map(plan=><PlanCard key={plan.id} plan={plan} current={membership.data?.current.plan.id===plan.id && !membership.error} busy={selecting!==null} activating={selecting===plan.id} onSelect={()=>selectPlan(plan)}/>) :
            <Text style={styles.planDesc}>No membership plans are published yet.</Text>}
        </ScrollView>
    </Screen>
  );
}

function PlanCard({plan,current,busy,activating,onSelect}: {plan:Plan;current:boolean;busy:boolean;activating:boolean;onSelect:()=>void}) {
  const price=plan.discount?.pricePaise??plan.pricePaise;
  const format=(paise:number)=>'₹'+(paise/100).toLocaleString('en-IN');
  return (
    <LinearGradient
      colors={plan.popular ? ['#3B0A4E','#631C87'] : ['#171021','#35203D']}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={styles.card}
    >
      {/* Most Popular */}
      {plan.popular && (
        <View style={styles.popularBadge}>
          <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
        </View>
      )}
      {/* Card pattern image overlay */}
      <Image
        source={require('../assets/images/card-patteren.png')}
        style={styles.cardPattern}
        resizeMode="contain"
      />
      {/* Price */}
      <Text style={styles.price}>
        {plan.pricePaise ? format(price) : 'Free'}
        {plan.pricePaise > 0 && <Text style={styles.perMonth}>{plan.interval==='once'?' one-time':' /'+plan.interval}</Text>}
      </Text>
      {plan.discount && <View style={{marginVertical:6}}><Text style={[styles.planDesc,{textDecorationLine:'line-through'}]}>{format(plan.pricePaise)}</Text><Text style={styles.planDesc}>{plan.discount.name}{plan.discount.expiresAt?` · Until ${new Date(plan.discount.expiresAt).toLocaleDateString()}`:''}</Text></View>}
      {/* Label */}
      <Text style={styles.planLabel}>{plan.name}</Text>
      {/* Description */}
      <Text style={styles.planDesc}>
        {plan.description || 'Membership plan'}
      </Text>
      <View style={{ marginTop: 20, marginBottom: 20 }}>
        <Entitlement name="Daily swipes" value={limitText(plan.swipeLimit)}/>
        <Entitlement name="Daily interests" value={limitText(plan.interestLimit)}/>
        <Entitlement name="See who liked" value={plan.canSeeWhoLiked?'Included':'Not included'}/>
        <Entitlement name="Advertisements" value={plan.adsVisible?'Shown':'Hidden'}/>
        <Entitlement name="Swipe rewind" value={plan.canRewindSwipe?'Included':'Not included'}/>
      </View>
      <TouchableOpacity disabled={current||busy} onPress={onSelect} accessibilityRole="button" accessibilityState={{disabled:current||busy}} style={styles.upgradeBtn}>
        <LinearGradient
          colors={['#A23AFF', '#DD39E7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.upgradeBtnGradient}
        >
          <Text style={styles.upgradeBtnText}>{current?'Current Plan':activating?'Activating…':'Select Plan'}</Text>
        </LinearGradient>
      </TouchableOpacity>

    </LinearGradient>
  );
}

function limitText(value:number){return value===-1?'Unlimited':value===0?'Not included':`${value} per day`;}
function Entitlement({name,value}:{name:string;value:string}){
  return <View style={styles.featureRow}><Icon name="check-circle" size={20} color="#B762FE" style={{marginRight:9}}/><Text style={styles.featureText}>{name}: {value}</Text></View>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1
  },
  headerWrap: {
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 8,
    marginBottom: 6,
    position: 'relative',
  },
  headerBack: {
    position: 'absolute',
    left: 18,
    top: 8,
    zIndex: 2,
    padding: 6,
    borderRadius: 18,
  },
  header: {
    color: '#fff',
    fontSize: 22,
    fontFamily: 'ZenDots-Regular',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: 0.3,
    marginTop: 6,
  },
  subHeader: {
    color: '#E0D6FB',
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    opacity: 0.76,
    textAlign: 'center',
    marginBottom: 2,
    letterSpacing: 0.13,
  },
  card: {
    width: '91%', maxWidth: 520,
    borderRadius: 28,
    marginBottom: 26,
    padding: 24,
    shadowColor: '#480057',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.19,
    shadowRadius: 21,
    elevation: 9,
    position: 'relative',
    overflow: 'hidden',
    marginTop: 10,
  },
  popularBadge: {
    position: 'absolute',
    top: 17,
    alignSelf: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 19,
    paddingVertical: 4,
    borderRadius: 15,
    zIndex: 9,
  },
  popularBadgeText: {
    color: '#631C87',
    fontFamily: 'Inter-Bold',
    fontSize: 13.5,
    letterSpacing: 0.8,
  },
  price: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 38,
    marginTop: 30,
    marginBottom: 0,
    letterSpacing: 0.5,
  },
  perMonth: {
    fontFamily: 'Inter-Regular',
    color: '#fff',
    fontSize: 18,
    opacity: 0.74,
  },
  planLabel: {
    color: '#fff',
    fontFamily: 'ZenDots-Regular',
    fontSize: 19,
    letterSpacing: 0.7,
    marginTop: 2,
    marginBottom: 4,
  },
  planDesc: {
    color: '#fff',
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    opacity: 0.8,
    marginBottom: 5,
    marginTop: 1,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 7,
  },
  featureText: {
    color: '#fff',
    fontFamily: 'Inter-Regular',
    fontSize: 15.3,
    letterSpacing: 0.14,
  },
  upgradeBtn: {
    marginTop: 7,
    marginBottom: 9,
    borderRadius: 13,
    overflow: 'hidden',
  },
  upgradeBtnGradient: {
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 13,
  },
  upgradeBtnText: {
    color: '#fff',
    fontSize: 17,
    fontFamily: 'Inter-Bold',
    letterSpacing: 0.8,
  },
  cancelAnytime: {
    color: '#fff',
    textAlign: 'center',
    opacity: 0.62,
    marginTop: 4,
    fontSize: 13.5,
    fontFamily: 'Inter-Regular',
    textDecorationLine: 'underline',
  },
  // Card pattern image overlay (replaces line art)
  cardPattern: {
    position: 'absolute',
    right: -110,
    bottom: 0,
    width: '100%',
    height: '100%',
    opacity: 0.45,
    top: 0,
  },
});
