import React from 'react';
import renderer,{act} from 'react-test-renderer';
import MainHeader from '../src/components/MainHeader';
import api from '../src/services/api';
import {browseCache} from '../src/services/browseCache';
import {Membership,Plan} from '../src/services/membership';

const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({
  useNavigation:()=>({navigate:mockNavigate}),
  useFocusEffect:(effect:()=>void)=>require('react').useEffect(effect,[effect]),
}));
jest.mock('../src/components/PremiumModal',()=> 'PremiumModal');

const free:Plan={id:'free',name:'Free',description:null,pricePaise:0,interval:'month',swipeLimit:5,
  interestLimit:3,canSeeWhoLiked:false,adsVisible:true,canRewindSwipe:false,published:true,popular:false,position:0};
const paid=(name:string):Plan=>({...free,id:name.toLowerCase(),name,pricePaise:49900});
const membership=(plan:Plan,expiresAt:string|null=null):Membership=>({current:{plan,startsAt:null,expiresAt,lastGrant:null},
  memberSince:'2026-01-01T00:00:00Z',history:[],nextPage:null});
afterEach(()=>{browseCache.invalidate('membership');jest.restoreAllMocks();mockNavigate.mockClear();});

it.each([
  [free,null,'Explore plans','Explore membership plans','creation',false],
  [paid('Premium'),null,'PREMIUM','Manage Premium membership','crown',true],
  [paid('Pro'),null,'PRO','Manage Pro membership','crown',true],
  [paid('Plus'),null,'PLUS','Manage Plus membership','crown',true],
  [paid('Pro'),'2000-01-01T00:00:00Z','Explore plans','Explore membership plans','creation',false],
] as const)('displays the membership action for %s with expiry %s',async(plan,expiry,label,accessibilityLabel,icon,manages)=>{
  jest.spyOn(api,'request').mockResolvedValue(membership(plan,expiry));
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<MainHeader/>);});
    expect(api.request).toHaveBeenCalledWith('/api/catalog/membership');
    expect(tree.root.findAll(node=>node.props.children===label).length).toBeGreaterThan(0);
    expect(tree.root.findAll(node=>node.props.name===icon).length).toBeGreaterThan(0);
    if(!manages)expect(tree.root.findAll(node=>node.props.name==='crown')).toHaveLength(0);
    const button=tree.root.findAll(node=>node.props.accessibilityLabel===accessibilityLabel&&typeof node.props.onPress==='function')[0];
    expect(button).toBeDefined();
    await act(async()=>button.props.onPress());
    if(manages)expect(mockNavigate).toHaveBeenCalledWith('PlansScreen');
    else expect(tree.root.findAll(node=>node.type===('PremiumModal' as any)&&node.props.visible).length).toBeGreaterThan(0);
  }finally{if(tree)await act(async()=>tree.unmount());}
});
