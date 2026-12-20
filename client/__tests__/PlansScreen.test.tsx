import React from 'react';
import renderer,{act} from 'react-test-renderer';
import {ActivityIndicator,Alert,Linking,Modal} from 'react-native';
import PlansScreen from '../src/screens/PlansScreen';
import api from '../src/services/api';
import type {Membership,Plan} from '../src/services/membership';
import type {Payment} from '../src/services/payments';

jest.mock('../src/components/Screen',()=>({children}:{children:React.ReactNode})=>children);
jest.mock('@react-navigation/native',()=>({
  useNavigation:()=>({goBack:jest.fn(),navigate:jest.fn()}),
  useFocusEffect:(effect:()=>void|(()=>void))=>require('react').useEffect(effect,[effect]),
}));

const free:Plan={id:'free',name:'Free',description:'Explore Match',pricePaise:0,interval:'month',
  swipeLimit:5,interestLimit:3,canSeeWhoLiked:false,canRewindSwipe:false,adsVisible:true,published:true,popular:false,position:2};
const premium:Plan={...free,id:'premium',name:'Premium',description:'More connections',pricePaise:49900,
  swipeLimit:-1,interestLimit:-1,canSeeWhoLiked:true,canRewindSwipe:true,adsVisible:false,popular:true,position:1};
const current=(plan:Plan):Membership=>({current:{plan,expiresAt:null,startsAt:null,lastGrant:null},
  memberSince:'2026-01-01T00:00:00Z',history:[],nextPage:null});

it('uses a skeleton and keeps the current plan separate from selectable plans',async()=>{
  let resolvePlans!:(value:Plan[])=>void;
  let resolveMember!:(value:Membership)=>void;
  const plans=new Promise<Plan[]>(resolve=>{resolvePlans=resolve;});
  const member=new Promise<Membership>(resolve=>{resolveMember=resolve;});
  const request=jest.spyOn(api,'request').mockImplementation(endpoint=>(endpoint.endsWith('/plans')?plans:member) as never);
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<PlansScreen/>);});
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Loading membership plans').length).toBeGreaterThan(0);
    await act(async()=>{resolveMember(current(free));});
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Loading membership plans').length).toBeGreaterThan(0);
    await act(async()=>{resolvePlans([premium,free]);});
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    const press=(label:string)=>tree.root.findAll(n=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];
    expect(press('Current plan Free').props.accessibilityState.expanded).toBe(false);
    expect(press('Select Free')).toBeUndefined();
    expect(press('Upgrade to Premium')).toBeDefined();
    await act(async()=>press('Current plan Free').props.onPress());
    expect(press('Current plan Free').props.accessibilityState.expanded).toBe(true);
    expect(press('View membership history')).toBeDefined();
  }finally{if(tree)await act(async()=>tree.unmount());request.mockRestore();}
});

it('opens Razorpay and activates a paid plan only after verified confirmation',async()=>{
  const payment:Payment={id:'test-payment',planId:'premium',planName:'Premium',amountPaise:49900,interval:'month',status:'pending',
    checkoutUrl:'https://rzp.io/test-checkout',createdAt:'2026-01-01T00:00:00Z',expiresAt:'2026-01-01T00:30:00Z',paidAt:null,providerPaymentId:null};
  let confirmed=false;
  const request=jest.spyOn(api,'request').mockImplementation(endpoint=>{
    if(endpoint.endsWith('/plans'))return Promise.resolve([premium,free]) as never;
    if(endpoint.endsWith('/payments?page=1'))return Promise.resolve({items:[],pending:null,nextPage:null}) as never;
    if(endpoint.endsWith('/payments'))return Promise.resolve(payment) as never;
    if(endpoint.endsWith('/verify'))return Promise.resolve({payment:confirmed?{...payment,status:'paid'}:payment,membership:current(confirmed?premium:free)}) as never;
    return Promise.resolve(current(free)) as never;
  });
  const browser=jest.spyOn(Linking,'openURL').mockResolvedValue(true);
  const nativeAlert=jest.spyOn(Alert,'alert');
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<PlansScreen/>);});
    const press=(label:string)=>tree.root.findAll(n=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];
    await act(async()=>press('Upgrade to Premium').props.onPress());
    expect(tree.root.findAllByType(Modal).some(m=>m.props.visible)).toBe(true);
    expect(nativeAlert).not.toHaveBeenCalled();
    await act(async()=>press('Continue to payment').props.onPress());
    expect(request).toHaveBeenCalledWith('/api/catalog/payments',{method:'POST',body:JSON.stringify({planId:'premium',expectedAmountPaise:49900})});
    expect(request.mock.calls.some(([url])=>url.endsWith('/membership/select'))).toBe(false);
    expect(browser).toHaveBeenCalledWith(payment.checkoutUrl);
    expect(press('Current plan Free')).toBeDefined();
    await act(async()=>press('Check payment').props.onPress());
    expect(press('Current plan Free')).toBeDefined();
    confirmed=true;
    await act(async()=>press('Check payment').props.onPress());
    await act(async()=>press('Done').props.onPress());
    expect(press('Current plan Premium')).toBeDefined();
    expect(press('Upgrade to Premium')).toBeUndefined();
    expect(press('Select Free')).toBeDefined();
  }finally{
    if(tree)await act(async()=>tree.unmount());
    browser.mockRestore();nativeAlert.mockRestore();request.mockRestore();
  }
});

it('lets a member return to Free via the no-charge selection API',async()=>{
  const request=jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(
    endpoint.endsWith('/plans')?[premium,free]:endpoint.endsWith('/select')?current(free):
      endpoint.includes('/payments')?{items:[],pending:null,nextPage:null}:current(premium)
  ) as never);
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<PlansScreen/>);});
    const press=(label:string)=>tree.root.findAll(n=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function')[0];
    await act(async()=>press('Select Free').props.onPress());
    await act(async()=>press('Activate plan').props.onPress());
    expect(request).toHaveBeenCalledWith('/api/catalog/membership/select',{method:'POST',body:JSON.stringify({planId:'free'})});
    await act(async()=>press('Done').props.onPress());
    expect(press('Current plan Free')).toBeDefined();
  }finally{if(tree)await act(async()=>tree.unmount());request.mockRestore();}
});
