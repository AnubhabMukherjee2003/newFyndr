// @refresh reset
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {
  ActivityIndicator,AppState,Image,Modal,Pressable,ScrollView,StyleSheet,Text,View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect,useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Screen from '../components/Screen';
import api from '../services/api';
import {browseCache} from '../services/browseCache';
import {Membership,Plan,useMembership} from '../services/membership';
import {openCheckout,payments,Payment,PaymentResult} from '../services/payments';
import type {RootStackParamList} from '../navigation/types';
import {colors,typography} from '../styles/theme';

const money=(paise:number)=>'₹'+(paise/100).toLocaleString('en-IN',{maximumFractionDigits:2});
const dateLabel=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const expiryLabel=(expiry:string|null)=>expiry?'Expires '+dateLabel(expiry):'No expiry';
const dailyLimit=(value:number)=>value===-1?'Unlimited':value===0?'Not included':value+' per day';

function PlanPrice({plan}:{plan:Plan}) {
  const price=plan.discount?.pricePaise??plan.pricePaise;
  return <View style={styles.priceBlock}>
    {plan.discount && <Text style={styles.originalPrice}>{money(plan.pricePaise)}</Text>}
    <View style={styles.priceRow}>
      <Text style={styles.reviewPrice}>{plan.pricePaise===0?'Free':money(price)}</Text>
      {plan.pricePaise>0 && <Text style={styles.interval}>{plan.interval==='once'?' one-time':' /'+plan.interval}</Text>}
    </View>
  </View>;
}

function PlanBenefits({plan}:{plan:Plan}) {
  const benefits=[
    {icon:'cards-outline',label:'Daily swipes',value:dailyLimit(plan.swipeLimit),included:plan.swipeLimit!==0},
    {icon:'heart-outline',label:'Daily interests',value:dailyLimit(plan.interestLimit),included:plan.interestLimit!==0},
    {icon:'account-heart-outline',label:'Daily matches',value:dailyLimit(plan.matchLimit??-1),included:plan.matchLimit!==0},
    {icon:'account-heart-outline',label:'See who liked you',value:plan.canSeeWhoLiked?'Included':'Not included',included:plan.canSeeWhoLiked},
    {icon:'undo-variant',label:'Swipe rewind',value:plan.canRewindSwipe?'Included':'Not included',included:plan.canRewindSwipe},
    {icon:plan.adsVisible?'advertisements':'advertisements-off',label:'Advertisements',value:plan.adsVisible?'Shown':'Hidden',included:!plan.adsVisible},
  ];
  return <View style={styles.benefits}>
    {benefits.map(benefit=><View key={benefit.label} style={styles.benefitRow}>
      <Icon name={benefit.icon} size={17} color={benefit.included?'#C7A1E8':'#898397'}/>
      <Text style={styles.benefitLabel}>{benefit.label}</Text>
      <Text style={[styles.benefitValue,!benefit.included&&styles.muted]}>{benefit.value}</Text>
    </View>)}
  </View>;
}

function CurrentMembership({current,expanded,onToggle,onHistory}:{
  current:Membership['current'];expanded:boolean;onToggle:()=>void;onHistory:()=>void;
}) {
  return <View style={styles.currentCard}>
    <Pressable accessibilityRole="button" accessibilityLabel={'Current plan '+current.plan.name}
      accessibilityState={{expanded}} onPress={onToggle} style={({pressed})=>[styles.currentSummary,pressed&&styles.pressed]}>
      <View style={styles.currentIcon}><Icon name="crown-outline" size={25} color="#D6AFF8"/></View>
      <View style={styles.currentInfo}>
        <Text style={styles.eyebrow}>Current plan</Text>
        <Text style={styles.currentName}>{current.plan.name}</Text>
        <Text style={styles.meta}>{expiryLabel(current.expiresAt)}</Text>
      </View>
      <View style={styles.currentRight}>
        <View style={styles.activePill}><View style={styles.activeDot}/><Text style={styles.activeText}>Active</Text></View>
        <Icon name={expanded?'chevron-up':'chevron-down'} size={22} color="#D9C2EA"/>
      </View>
    </Pressable>
    {expanded && <View style={styles.currentDetails}>
      {current.startsAt&&<View style={styles.detailLine}><Text style={styles.meta}>Started</Text><Text style={styles.benefitValue}>{dateLabel(current.startsAt)}</Text></View>}
      <PlanBenefits plan={current.plan}/>
      <Pressable accessibilityRole="button" accessibilityLabel="View membership history" onPress={onHistory}
        style={({pressed})=>[styles.historyLink,pressed&&styles.pressed]}>
        <Icon name="history" size={18} color="#D8A9F9"/><Text style={styles.linkText}>Membership history</Text><Icon name="chevron-right" size={18} color="#D8A9F9"/>
      </Pressable>
    </View>}
  </View>;
}

function PlanCard({plan,disabled,actionLabel,onSelect}: {plan:Plan;disabled:boolean;actionLabel:string;onSelect:()=>void}) {
  const price=plan.discount?.pricePaise??plan.pricePaise;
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
      <Text style={styles.cardPrice}>
        {plan.pricePaise ? money(price) : 'Free'}
        {plan.pricePaise > 0 && <Text style={styles.perMonth}>{plan.interval==='once'?' one-time':' /'+plan.interval}</Text>}
      </Text>
      {plan.discount && <View style={{marginVertical:6}}><Text style={[styles.planDesc,{textDecorationLine:'line-through'}]}>{money(plan.pricePaise)}</Text><Text style={styles.planDesc}>{plan.discount.name}{plan.discount.expiresAt?` · Until ${new Date(plan.discount.expiresAt).toLocaleDateString()}`:''}</Text></View>}
      {/* Label */}
      <Text style={styles.planLabel}>{plan.name}</Text>
      {/* Description */}
      <Text style={styles.planDesc}>
        {plan.description || 'Membership plan'}
      </Text>
      <View style={{ marginTop: 20, marginBottom: 20 }}>
        <Entitlement name="Daily swipes" value={dailyLimit(plan.swipeLimit)}/>
        <Entitlement name="Daily interests" value={dailyLimit(plan.interestLimit)}/>
        <Entitlement name="Daily matches" value={dailyLimit(plan.matchLimit??-1)}/>
        <Entitlement name="See who liked" value={plan.canSeeWhoLiked?'Included':'Not included'}/>
        <Entitlement name="Advertisements" value={plan.adsVisible?'Shown':'Hidden'}/>
        <Entitlement name="Swipe rewind" value={plan.canRewindSwipe?'Included':'Not included'}/>
      </View>
      <Pressable disabled={disabled} onPress={onSelect} accessibilityRole="button" accessibilityLabel={actionLabel}
        accessibilityState={{disabled}} style={({pressed})=>[styles.upgradeBtn,disabled&&styles.primaryDisabled,pressed&&styles.pressed]}>
        <LinearGradient
          colors={['#A23AFF', '#DD39E7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.upgradeBtnGradient}
        >
          <Text style={styles.upgradeBtnText}>{actionLabel}</Text>
        </LinearGradient>
      </Pressable>

    </LinearGradient>
  );
}

function Entitlement({name,value}:{name:string;value:string}){
  return <View style={styles.featureRow}><Icon name="check-circle" size={20} color="#B762FE" style={{marginRight:9}}/><Text style={styles.featureText}>{name}: {value}</Text></View>;
}

function PlansSkeleton(){
  return <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
    accessible accessibilityRole="progressbar" accessibilityLabel="Loading membership plans">
    <View style={styles.currentCard}>
      <View style={styles.currentSummary}>
        <View style={[styles.skeletonBlock,{width:44,height:44,borderRadius:15}]}/>
        <View style={[styles.currentInfo,{gap:8}]}>
          <View style={[styles.skeletonBlock,{width:'45%',height:10}]}/>
          <View style={[styles.skeletonBlock,{width:'64%',height:20}]}/>
          <View style={[styles.skeletonBlock,{width:'36%',height:10}]}/>
        </View>
        <View style={[styles.skeletonBlock,{width:64,height:22,borderRadius:12}]}/>
      </View>
    </View>
    <View style={[styles.skeletonBlock,{width:'45%',height:15,marginTop:9}]}/>
    <View style={[styles.skeletonBlock,{width:'76%',height:10}]}/>
    {[0,1].map(index=><View key={index} style={styles.skeletonPlan}>
      <View style={[styles.skeletonBlock,{width:'44%',height:17,borderRadius:10,alignSelf:'center'}]}/>
      <View style={[styles.skeletonBlock,{width:'42%',height:29,marginTop:6}]}/>
      <View style={[styles.skeletonBlock,{width:'50%',height:19}]}/>
      <View style={[styles.skeletonBlock,{width:'90%',height:11}]}/>
      <View style={[styles.skeletonBlock,{width:'67%',height:11}]}/>
      <View style={{gap:12,marginVertical:12}}>
        {[0,1,2,3,4,5].map(item=><View key={item} style={{flexDirection:'row',alignItems:'center',gap:9}}>
          <View style={[styles.skeletonBlock,{width:18,height:18,borderRadius:9}]}/>
          <View style={[styles.skeletonBlock,{height:12,width:item%2===0?'72%':'57%'}]}/>
        </View>)}
      </View>
      <View style={[styles.skeletonBlock,{width:'100%',height:45,borderRadius:16}]}/>
    </View>)}
  </ScrollView>;
}

export default function PlansScreen() {
  const navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const membership=useMembership();
  const [plans,setPlans]=useState<Plan[]>([]);
  const [catalogReady,setCatalogReady]=useState(false);
  const [loading,setLoading]=useState(true);
  const [catalogError,setCatalogError]=useState(false);
  const [revision,setRevision]=useState(0);
  const [expanded,setExpanded]=useState(false);
  const [confirmation,setConfirmation]=useState<Plan|null>(null);
  const [selecting,setSelecting]=useState(false);
  const [selectionError,setSelectionError]=useState('');
  const [activated,setActivated]=useState<Membership|null>(null);
  const activationLock=useRef(false);
  const [pending,setPending]=useState<Payment|null>(null);
  const [paymentError,setPaymentError]=useState('');
  const [paymentNotice,setPaymentNotice]=useState('');
  const paymentLock=useRef(false);

  useFocusEffect(useCallback(()=>{
    let live=true;
    payments.list().then(page=>{if(live)setPending(page.pending??null);}).catch(()=>{});
    return()=>{live=false;};
  },[]));

  const applyPayment=useCallback((result:PaymentResult)=>{
    membership.setData(result.membership);
    setPending(result.payment.status==='pending'?result.payment:null);
    if(result.payment.status==='paid'){
      setConfirmation(null);setExpanded(false);setActivated(result.membership);
      setPaymentNotice('Payment confirmed.');
    }else if(result.payment.status==='pending'){
      setPaymentNotice('Payment is still pending. Complete checkout and check again.');
    }else setPaymentNotice('Checkout '+result.payment.status+'. You can choose a plan again.');
  },[membership.setData]);

  const checkPayment=useCallback(async(id:string,cancel=false)=>{
    if(paymentLock.current)return;
    paymentLock.current=true;setSelecting(true);setPaymentError('');
    try{applyPayment(await (cancel?payments.cancel(id):payments.verify(id)));}
    catch(error){setPaymentError(error instanceof Error?error.message:'Could not check payment. Try again.');}
    finally{paymentLock.current=false;setSelecting(false);}
  },[applyPayment]);

  useEffect(()=>{
    if(!pending)return;
    let previous=AppState.currentState;
    const subscription=AppState.addEventListener('change',next=>{
      if(next==='active'&&previous!=='active')void checkPayment(pending.id);
      previous=next;
    });
    return()=>subscription.remove();
  },[pending,checkPayment]);

  useFocusEffect(useCallback(()=>{
    let live=true;
    setLoading(true);setCatalogError(false);
    browseCache.read<Plan[]>('catalog/plans',()=>api.request('/api/catalog/plans'),true).then(rows=>{
      if(live){setPlans(rows);setCatalogReady(true);}
    }).catch(()=>{if(live)setCatalogError(true);}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[revision]));

  const current=membership.data?.current;
  const availablePlans=plans.filter(plan=>plan.id!==current?.plan.id);
  const ready=!!current&&catalogReady;
  const waiting=!ready&&(membership.loading||loading);
  const refreshError=catalogError||membership.error;
  const canSelect=ready&&!refreshError&&!membership.loading&&!loading&&!selecting&&!pending;

  function retry(){
    void membership.refresh();
    setRevision(value=>value+1);
  }
  async function resumeCheckout(){
    if(!pending||paymentLock.current)return;
    paymentLock.current=true;setSelecting(true);setPaymentError('');
    try{
      const payment=pending.checkoutUrl?pending:await payments.create(pending.planId,pending.amountPaise);
      setPending(payment);
      await openCheckout(payment);
    }catch(error){setPaymentError(error instanceof Error?error.message:'Could not open checkout.');}
    finally{paymentLock.current=false;setSelecting(false);}
  }

  function review(plan:Plan){
    if(!canSelect)return;
    setSelectionError('');setActivated(null);setConfirmation(plan);
  }

  function close(){
    if(activationLock.current)return;
    setConfirmation(null);setActivated(null);setSelectionError('');
  }

  async function activate(){
    if(!confirmation||activationLock.current)return;
    activationLock.current=true;
    setSelecting(true);setSelectionError('');
    try{
      const amount=confirmation.discount?.pricePaise??confirmation.pricePaise;
      if(amount>0){
        const payment=await payments.create(confirmation.id,amount);
        setPending(payment);setPaymentNotice('Complete payment in Razorpay, then return to Match.');
        await openCheckout(payment);
        setConfirmation(null);
      }else{
        const next=await api.request<Membership>('/api/catalog/membership/select',{
          method:'POST',body:JSON.stringify({planId:confirmation.id}),
        });
        membership.setData(next);
        setExpanded(false);setActivated(next);
      }
    }catch(error){
      setSelectionError(error instanceof Error?error.message:'Could not continue. Try again.');
      payments.list().then(page=>setPending(page.pending??null)).catch(()=>{});
    }finally{
      activationLock.current=false;setSelecting(false);
    }
  }

  return <Screen>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" style={({pressed})=>[styles.back,pressed&&styles.pressed]} onPress={()=>navigation.goBack()}>
        <Icon name="chevron-left" size={28} color="white"/>
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>Choose the plan that matches your intent</Text>
    </View>
    {waiting?<PlansSkeleton/>:!ready?<View style={styles.loadingScreen}>
      <Icon name="cloud-alert" size={34} color="#D7A9EF"/>
      <Text style={styles.errorText}>Couldn’t load your membership plans.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}><Text style={styles.linkText}>Try again</Text></Pressable>
    </View>:<ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <CurrentMembership current={current!} expanded={expanded} onToggle={()=>setExpanded(value=>!value)}
        onHistory={()=>navigation.navigate('SubscriptionHistoryScreen')}/>
      {refreshError&&<Pressable accessibilityRole="button" onPress={retry} style={styles.refreshError}>
        <Text style={styles.errorText}>Couldn’t refresh the plans. Tap to retry.</Text>
      </Pressable>}
      <View style={styles.sectionHeader}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Available plans</Text>
        {!selecting&&(membership.loading||loading)&&<ActivityIndicator size="small" color="#C194F6" accessibilityLabel="Refreshing membership plans"/>}
      </View>
      <Text style={styles.sectionNote}>Choose a plan. Paid plans activate after payment is confirmed.</Text>
      {pending&&<View style={styles.pendingCard}>
        <Text style={styles.optionName}>{pending.planName} checkout · {money(pending.amountPaise)}</Text>
        <Text style={styles.meta}>{paymentNotice||'Your membership will update after Razorpay confirms payment.'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Open checkout" disabled={selecting} onPress={resumeCheckout} style={styles.confirmButton}><Text style={styles.primaryText}>Open checkout</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Check payment" disabled={selecting} onPress={()=>checkPayment(pending.id)} style={styles.secondary}>
          {selecting?<ActivityIndicator color="#E6B8FF"/>:<Text style={styles.secondaryText}>Check payment</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel checkout" disabled={selecting} onPress={()=>checkPayment(pending.id,true)} style={styles.retry}><Text style={styles.linkText}>Cancel checkout</Text></Pressable>
      </View>}
      {!!paymentError&&<Text accessibilityRole="alert" style={styles.errorText}>{paymentError}</Text>}
      {!pending&&!!paymentNotice&&<Text style={styles.meta}>{paymentNotice}</Text>}
      {availablePlans.map(plan=><PlanCard key={plan.id} plan={plan} disabled={!canSelect}
        actionLabel={(plan.pricePaise>current!.plan.pricePaise?'Upgrade to ':'Select ')+plan.name} onSelect={()=>review(plan)}/>)}
      {availablePlans.length===0&&<View style={styles.empty}><Icon name="check-circle-outline" size={28} color="#C9ABE7"/><Text style={styles.meta}>You’re on the only available membership plan.</Text></View>}
    </ScrollView>}
    <Modal visible={!!confirmation||!!activated} transparent animationType="slide" onRequestClose={close}>
      <SafeAreaView style={styles.overlay} edges={['top','bottom','left','right']}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false}/>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.handle}/>
          <ScrollView bounces={false} contentContainerStyle={styles.sheetContent}>
            {activated?<View style={styles.success}>
              <View style={styles.successIcon}><Icon name="check-decagram" size={46} color="#91E2BB"/></View>
              <Text accessibilityRole="header" style={styles.sheetTitle}>Plan activated</Text>
              <Text style={styles.successText}>{activated.current.plan.name} is your current membership.</Text>
              <Text style={styles.meta}>{expiryLabel(activated.current.expiresAt)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Done" onPress={close} style={({pressed})=>[styles.confirmButton,pressed&&styles.pressed]}>
                <Text style={styles.primaryText}>Done</Text>
              </Pressable>
            </View>:confirmation&&<>
              <Text accessibilityRole="header" style={styles.sheetTitle}>Confirm {confirmation.name}</Text>
              <View style={styles.reviewCard}>
                <View style={styles.reviewIcon}><Icon name="crown-outline" size={28} color="#D5ADF6"/></View>
                <View style={styles.currentInfo}><Text style={styles.optionName}>{confirmation.name}</Text><Text style={styles.meta}>{confirmation.interval==='once'?'One-time plan':confirmation.interval==='year'?'Yearly plan':'Monthly plan'}</Text></View>
                <PlanPrice plan={confirmation}/>
              </View>
              <Text style={styles.reviewNote}>{(confirmation.discount?.pricePaise??confirmation.pricePaise)>0?'Continue to Razorpay to pay for this membership period. Your plan activates only after payment is confirmed.':'Activate this plan at no charge.'}</Text>
              {!!selectionError&&<Text accessibilityRole="alert" style={styles.errorText}>{selectionError}</Text>}
              <Pressable accessibilityRole="button" accessibilityLabel={(confirmation.discount?.pricePaise??confirmation.pricePaise)>0?'Continue to payment':'Activate plan'} disabled={selecting}
                accessibilityState={{disabled:selecting,busy:selecting}} onPress={activate} style={({pressed})=>[styles.confirmButton,pressed&&styles.pressed]}>
                {selecting?<ActivityIndicator color="white" accessibilityLabel="Activating plan"/>:<Text style={styles.primaryText}>{(confirmation.discount?.pricePaise??confirmation.pricePaise)>0?'Continue to payment':'Activate plan'}</Text>}
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Cancel" disabled={selecting} onPress={close} style={styles.secondary}>
                <Text style={styles.secondaryText}>Cancel</Text>
              </Pressable>
              </>}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  </Screen>;
}

const styles=StyleSheet.create({
  header:{flexDirection:'row',alignItems:'center',paddingHorizontal:18,paddingTop:20,paddingBottom:20,gap:8},
  back:{width:46,height:44,alignItems:'center',justifyContent:'center',marginLeft:-8,borderRadius:12},
  title:{flex:1,fontFamily:typography.fonts.display,fontSize:18,lineHeight:24,color:colors.textPrimary},
  scroll:{flex:1},
  content:{paddingHorizontal:18,paddingTop:4,paddingBottom:22,gap:12,width:'100%',maxWidth:560,alignSelf:'center'},
  loadingScreen:{flex:1,alignItems:'center',justifyContent:'center',gap:12,paddingHorizontal:24},
  skeletonBlock:{backgroundColor:'#5B416E',borderRadius:5,opacity:0.65},
  skeletonPlan:{borderRadius:24,backgroundColor:'#2B1C40',borderColor:'#432E56',borderWidth:1,padding:20,gap:9,minHeight:320},
  currentCard:{borderRadius:20,backgroundColor:'#211A32',borderWidth:1,borderColor:'#493954',overflow:'hidden'},
  currentSummary:{minHeight:106,padding:15,flexDirection:'row',alignItems:'center',gap:12},
  currentIcon:{width:44,height:44,borderRadius:15,backgroundColor:'#402B59',alignItems:'center',justifyContent:'center'},
  currentInfo:{flex:1,minWidth:0,gap:3},
  eyebrow:{fontFamily:typography.fonts.medium,fontSize:12,color:'#B8A9C9'},
  currentName:{fontFamily:typography.fonts.display,fontSize:20,color:'#FFF'},
  meta:{fontFamily:typography.fonts.regular,color:'#C6BBD2',fontSize:13,lineHeight:18},
  currentRight:{alignItems:'flex-end',gap:10},
  activePill:{backgroundColor:'#203D34',flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8,paddingVertical:5,borderRadius:10},
  activeDot:{width:6,height:6,borderRadius:3,backgroundColor:'#8DE0B3'},
  activeText:{color:'#9BE5BC',fontFamily:typography.fonts.medium,fontSize:11},
  currentDetails:{borderTopWidth:1,borderTopColor:'#493954',padding:15,gap:14},
  detailLine:{flexDirection:'row',justifyContent:'space-between',gap:8},
  historyLink:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},
  linkText:{fontFamily:typography.fonts.medium,color:'#E6B8FF',fontSize:14},
  sectionHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:8},
  sectionTitle:{fontFamily:typography.fonts.bold,fontSize:19,color:'#FFF'},
  sectionNote:{fontFamily:typography.fonts.regular,fontSize:12,color:'#C1B3D0',lineHeight:17,marginTop:-6},
  optionName:{fontFamily:typography.fonts.bold,fontSize:17,color:'#FFF'},
  priceBlock:{alignItems:'flex-end',flexShrink:1},
  priceRow:{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',justifyContent:'flex-end',columnGap:3},
  reviewPrice:{fontFamily:typography.fonts.display,color:'#FFF',fontSize:19},
  interval:{color:'#C3B5D1',fontFamily:typography.fonts.regular,fontSize:11},
  originalPrice:{textDecorationLine:'line-through',color:'#B6A8C6',fontFamily:typography.fonts.regular,fontSize:11,marginBottom:2},
  benefits:{gap:10},
  benefitRow:{flexDirection:'row',alignItems:'center',gap:8},
  benefitLabel:{fontFamily:typography.fonts.regular,fontSize:13,color:'#D6CADF',flex:1},
  benefitValue:{fontFamily:typography.fonts.medium,fontSize:13,color:'#F3E8FC',textAlign:'right',flexShrink:1},
  muted:{color:'#A69AB4'},
  empty:{alignItems:'center',padding:28,gap:10},
  primaryDisabled:{opacity:0.68},
  card: {
    width: '100%', maxWidth: 520,
    alignSelf: 'center',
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
  cardPrice: {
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
    flex: 1,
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
  primaryText:{fontFamily:typography.fonts.bold,color:'#FFF',fontSize:15,textAlign:'center'},
  pressed:{opacity:0.75},
  errorText:{fontFamily:typography.fonts.regular,fontSize:14,lineHeight:20,color:'#F1ACB6',textAlign:'center'},
  retry:{padding:12},
  refreshError:{backgroundColor:'#3D2639',borderRadius:12,padding:10},
  pendingCard:{backgroundColor:'#281D3A',borderWidth:1,borderColor:'#634D77',borderRadius:18,padding:14,gap:10},
  overlay:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(10,6,23,0.78)',paddingHorizontal:12},
  sheet:{width:'100%',maxWidth:560,maxHeight:'92%',alignSelf:'center',borderRadius:24,backgroundColor:'#281D3A',borderWidth:1,borderColor:'#634D77',overflow:'hidden'},
  handle:{width:42,height:4,borderRadius:3,backgroundColor:'#8A769E',alignSelf:'center',marginTop:12},
  sheetContent:{padding:20,gap:15},
  sheetTitle:{fontFamily:typography.fonts.display,fontSize:21,color:'#FFF',lineHeight:28},
  reviewCard:{flexDirection:'row',alignItems:'center',gap:11,borderRadius:15,padding:12,backgroundColor:'#362748',borderWidth:1,borderColor:'#594369'},
  reviewIcon:{width:46,height:46,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:'#4B3264'},
  reviewNote:{fontFamily:typography.fonts.regular,fontSize:14,color:'#D2C2DE',lineHeight:21},
  confirmButton:{alignSelf:'stretch',minHeight:52,paddingHorizontal:18,paddingVertical:13,borderRadius:14,backgroundColor:'#8C3DCB',alignItems:'center',justifyContent:'center'},
  secondary:{minHeight:44,borderWidth:1,borderColor:'#675175',borderRadius:13,alignItems:'center',justifyContent:'center'},
  secondaryText:{fontFamily:typography.fonts.medium,fontSize:14,color:'#D7C9E5'},
  success:{alignItems:'center',gap:12,paddingBottom:2},
  successIcon:{width:78,height:78,borderRadius:39,backgroundColor:'#22443A',alignItems:'center',justifyContent:'center',marginBottom:4},
  successText:{fontFamily:typography.fonts.regular,color:'#E5D8EE',fontSize:15,textAlign:'center',lineHeight:22},
});
