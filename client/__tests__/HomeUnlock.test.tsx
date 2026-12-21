import React from 'react';
import renderer, {act} from 'react-test-renderer';
import HomeScreen from '../src/screens/HomeScreen';
import api from '../src/services/api';
import {matching, feedProfileParams, type FeedPage, type Match} from '../src/services/matching';
import {browseCache} from '../src/services/browseCache';
import type {Membership,Plan} from '../src/services/membership';
import type {Entitlements} from '../src/services/planAccess';
import * as planAccess from '../src/services/planAccess';

jest.mock('../src/components/Screen', () => ({children}: {children: React.ReactNode}) => children);
jest.mock('../src/components/MainHeader', () => 'MainHeader');
jest.mock('../src/services/capabilities', () => ({useCommunityAvailable: () => true}));
jest.mock('@react-navigation/native', () => ({useFocusEffect: (effect: () => void) => require('react').useEffect(effect,[effect])}));

const free:Plan={id:'free',name:'Free',pricePaise:0,description:null,interval:'month',swipeLimit:5,interestLimit:3,canSeeWhoLiked:false,adsVisible:true,canRewindSwipe:false,published:true,popular:false,position:0};
const membership=(plan:Plan,expiresAt:string|null=null):Membership=>({current:{plan,expiresAt,startsAt:null,lastGrant:null},memberSince:'2026-01-01T00:00:00Z',history:[],nextPage:null});

const allowance=(planId='free',swipes=5,interests=3,matches=2):Entitlements=>({planId,planName:planId,swipesRemaining:swipes,interestsRemaining:interests,matchesRemaining:matches,canSeeWhoLiked:false,canRewindSwipe:false,resetAt:new Date(Date.now()+3600000).toISOString()});
const feedPage:FeedPage={items:['Candidate One','Candidate Two','Candidate Three','Candidate Four'].map((name,index)=>({
  candidate:{id:'candidate-'+index,name,profileData:null,role:{id:'investor',roleName:'Test Investor'}},
  score:.8-index*.1,coverage:1,matchTier:'SCORED',
})),nextCursor:null};
beforeEach(()=>{jest.spyOn(matching,'feed').mockResolvedValue(feedPage);});
afterEach(() => {browseCache.invalidate('trust/me','membership','entitlements','feed');jest.restoreAllMocks();});

it('shows real potential matches within the daily allowance and provides separate trust actions', async () => {
  const feed = jest.spyOn(matching,'feed');
  jest.spyOn(matching,'matches').mockResolvedValue([
    {id:'missing-peer', createdAt:'2026-01-02'} as Match,
    {id:'match', createdAt:'2026-01-01', receiver:{id:'peer', name:'Valid peer', roleSchema:null, profileData:null}},
  ]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/entitlements')?allowance():{commitment:'Full time',assets:[]}) as never);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test',isVerified:true});
  const navigation = {navigate:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  await act(async () => {tree = renderer.create(<HomeScreen navigation={navigation}/>);});
  expect(tree.root.findAll(node => node.props.children === 'Valid peer').length).toBeGreaterThan(0);
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Trust score').some(node=>node.props.accessibilityValue?.now===67)).toBe(true);
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Identity verified').length).toBeGreaterThan(0);
  const button = (label:string) => tree.root.find(node =>
    node.props.accessibilityLabel === label && typeof node.props.onPress === 'function');
  await act(async () => button('Open Profile').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('Profile');
  await act(async () => button('Search Discover').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('Discover',{focusSearch:true});
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Unlock Matches')).toHaveLength(0);
  expect(feed).toHaveBeenCalled();
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='View potential match Candidate One').length).toBeGreaterThan(0);
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='View potential match Candidate Two').length).toBeGreaterThan(0);
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='View potential match Candidate Three')).toHaveLength(0);
  await act(async()=>button('View potential match Candidate One').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('UserDetailScreen',feedProfileParams(feedPage.items[0]));
  await act(async()=>button('See all potential matches').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('Discover');
  await act(async () => button('Add commitment level').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('TrustProfile');
  await act(async () => button('Record intro video').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('RecordIntroVideoScreen');
  await act(async () => button('Add government ID').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('TrustProfile');
  await act(async () => tree.unmount());
});

it.each(['Premium','Pro','Plus'])('hides the locked Home preview for active %s membership',async name=>{
  const plan={...free,id:name.toLowerCase(),name,pricePaise:49900};
  jest.spyOn(matching,'matches').mockResolvedValue([]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test'});
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/entitlements')?{...allowance(plan.id),swipesRemaining:null,interestsRemaining:null,matchesRemaining:null}:{commitment:null,assets:[]}) as never);
  const navigation={navigate:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<HomeScreen navigation={navigation}/>);});
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Unlock Matches')).toHaveLength(0);
    expect(tree.root.findAll(node=>node.props.children==='Potential Matches Are Waiting').length).toBeGreaterThan(0);
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='View potential match Candidate Three').length).toBeGreaterThan(0);
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='View potential match Candidate Four')).toHaveLength(0);
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Search Discover').length).toBeGreaterThan(0);
  }finally{if(tree)await act(async()=>tree.unmount());}
});


it.each([
  ['swipe',allowance('free',0,3,2)],
  ['interest',allowance('free',5,0,2)],
  ['match',allowance('free',5,3,0)],
] as const)('opens the same plans page after Free reaches its %s limit',async (_name,usage)=>{
  jest.spyOn(matching,'matches').mockResolvedValue([]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test'});
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/entitlements')?usage:{commitment:null,assets:[]}) as never);
  const navigation={navigate:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<HomeScreen navigation={navigation}/>);});
    expect(tree.root.findAll(node=>node.props.accessibilityLabel?.startsWith('View potential match '))).toHaveLength(0);
    expect(matching.feed).not.toHaveBeenCalled();
    const button=tree.root.find(node=>node.props.accessibilityLabel==='Unlock Matches'&&typeof node.props.onPress==='function');
    await act(async()=>button.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('PlansScreen');
  }finally{if(tree)await act(async()=>tree.unmount());}
});

it('opens the saved introduction from Home once the video has been uploaded',async ()=>{
  jest.spyOn(matching,'matches').mockResolvedValue([]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test'});
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/entitlements')?allowance():{commitment:null,assets:[{slot:'intro'}]}) as never);
  const navigation={navigate:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<HomeScreen navigation={navigation}/>);});
    const button=tree.root.find(node=>node.props.accessibilityLabel==='Watch intro video'&&typeof node.props.onPress==='function');
    await act(async()=>button.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('SavedIntroVideoScreen',{personId:'me'});
  }finally{if(tree)await act(async()=>tree.unmount());}
});

it('shows an honest empty state when the unlocked feed has no candidates',async()=>{
  jest.mocked(matching.feed).mockResolvedValue({items:[],nextCursor:null});
  jest.spyOn(matching,'matches').mockResolvedValue([]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test'});
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/entitlements')?allowance():{commitment:null,assets:[]}) as never);
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<HomeScreen navigation={{navigate:jest.fn()}}/>);});
    expect(tree.root.findAll(node=>node.props.children==='No new potential matches right now.').length).toBeGreaterThan(0);
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Unlock Matches')).toHaveLength(0);
  }finally{if(tree)await act(async()=>tree.unmount());}
});

it('retries a failed preview independently of existing matches',async()=>{
  jest.mocked(matching.feed).mockRejectedValueOnce(new Error('Network error')).mockResolvedValue(feedPage);
  jest.spyOn(matching,'matches').mockResolvedValue([]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test'});
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/entitlements')?allowance('free',5,3,1):{commitment:null,assets:[]}) as never);
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<HomeScreen navigation={{navigate:jest.fn()}}/>);});
    const retry=tree.root.find(node=>node.props.accessibilityLabel==='Retry potential matches'&&typeof node.props.onPress==='function');
    await act(async()=>retry.props.onPress());
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='View potential match Candidate One').length).toBeGreaterThan(0);
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='View potential match Candidate Two')).toHaveLength(0);
  }finally{if(tree)await act(async()=>tree.unmount());}
});

it('switches the preview to Unlock Matches at the daily limit and restores it after allowance returns',async()=>{
  const current={
    usage:allowance('free',5,3,1),loading:false,recordSwipe:jest.fn(),
    recordLimit:jest.fn(),refresh:jest.fn(),
  };
  jest.spyOn(planAccess,'usePlanUsage').mockImplementation(()=>current);
  jest.spyOn(matching,'matches').mockResolvedValue([]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test'});
  jest.spyOn(api,'request').mockResolvedValue({commitment:null,assets:[]});
  const navigation={navigate:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  const has=(label:string)=>tree.root.findAll(node=>node.props.accessibilityLabel===label).length>0;
  try{
    await act(async()=>{tree=renderer.create(<HomeScreen navigation={navigation}/>);});
    expect(has('View potential match Candidate One')).toBe(true);
    expect(has('Unlock Matches')).toBe(false);
    current.usage=allowance('free',5,3,0);
    await act(async()=>tree.update(<HomeScreen navigation={navigation}/>));
    expect(has('View potential match Candidate One')).toBe(false);
    expect(has('Unlock Matches')).toBe(true);
    current.usage=allowance('free',5,3,2);
    await act(async()=>tree.update(<HomeScreen navigation={navigation}/>));
    expect(has('Unlock Matches')).toBe(false);
    expect(has('View potential match Candidate One')).toBe(true);
    expect(has('View potential match Candidate Two')).toBe(true);
  }finally{if(tree)await act(async()=>tree.unmount());}
});
