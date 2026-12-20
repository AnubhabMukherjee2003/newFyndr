import React from 'react';
import renderer,{act} from 'react-test-renderer';
import MainHeader from '../src/components/MainHeader';
import api from '../src/services/api';
import {browseCache} from '../src/services/browseCache';
import {Membership,Plan,preferredUpgradePlan} from '../src/services/membership';

const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({
  useNavigation:()=>({navigate:mockNavigate}),
  useFocusEffect:(effect:()=>void)=>require('react').useEffect(effect,[effect]),
}));

const free:Plan={id:'free',name:'Free',description:null,pricePaise:0,interval:'month',swipeLimit:5,
  interestLimit:3,canSeeWhoLiked:false,adsVisible:true,canRewindSwipe:false,published:true,popular:false,position:0};
const paid=(name:string):Plan=>({...free,id:name.toLowerCase(),name,pricePaise:49900});
const membership=(plan:Plan,expiresAt:string|null=null):Membership=>({current:{plan,startsAt:null,expiresAt,lastGrant:null},
  memberSince:'2026-01-01T00:00:00Z',history:[],nextPage:null});
afterEach(()=>{browseCache.invalidate('membership','catalog/plans');jest.restoreAllMocks();mockNavigate.mockClear();});

it.each([
  [free,null,'Go Premium','Go Premium, view membership plans','crown'],
  [paid('Premium'),null,'PREMIUM','Manage Premium membership','crown'],
  [paid('Pro'),null,'PRO','Manage Pro membership','crown'],
  [paid('Plus'),null,'PLUS','Manage Plus membership','crown'],
  [paid('Pro'),'2000-01-01T00:00:00Z','Go Premium','Go Premium, view membership plans','crown'],
] as const)('displays the membership action for %s with expiry %s',async(plan,expiry,label,accessibilityLabel,icon)=>{
  const catalogue=[free,{...paid('Premium'),popular:true},{...paid('Pro'),pricePaise:99900}];
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint==='/api/catalog/plans'?catalogue:membership(plan,expiry)) as never);
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<MainHeader/>);});
    expect(api.request).toHaveBeenCalledWith('/api/catalog/membership');
    expect(tree.root.findAll(node=>node.props.children===label).length).toBeGreaterThan(0);
    expect(tree.root.findAll(node=>node.props.name===icon).length).toBeGreaterThan(0);
    expect(tree.root.findAll(node=>node.props.name==='creation')).toHaveLength(0);
    const button=tree.root.findAll(node=>node.props.accessibilityLabel===accessibilityLabel&&typeof node.props.onPress==='function')[0];
    expect(button).toBeDefined();
    await act(async()=>button.props.onPress());
    expect(mockNavigate).toHaveBeenCalledWith('PlansScreen');
  }finally{if(tree)await act(async()=>tree.unmount());}
});


it('uses an admin-selected popular plan, or the highest priced published plan',()=>{
  const premium={...paid('Scale'),popular:true};
  const pro={...paid('Enterprise'),pricePaise:99900};
  expect(preferredUpgradePlan([free,premium,pro])?.name).toBe('Scale');
  expect(preferredUpgradePlan([free,{...premium,popular:false},pro])?.name).toBe('Enterprise');
  expect(preferredUpgradePlan([free,{...pro,published:false}])).toBeNull();
});
