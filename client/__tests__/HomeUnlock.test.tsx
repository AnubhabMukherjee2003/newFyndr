import React from 'react';
import renderer, {act} from 'react-test-renderer';
import HomeScreen from '../src/screens/HomeScreen';
import api from '../src/services/api';
import {matching, type Match} from '../src/services/matching';
import {browseCache} from '../src/services/browseCache';
import type {Membership,Plan} from '../src/services/membership';

jest.mock('../src/components/Screen', () => ({children}: {children: React.ReactNode}) => children);
jest.mock('../src/components/MainHeader', () => 'MainHeader');
jest.mock('../src/services/capabilities', () => ({useCommunityAvailable: () => true}));
jest.mock('@react-navigation/native', () => ({useFocusEffect: (effect: () => void) => require('react').useEffect(effect,[effect])}));

const free:Plan={id:'free',name:'Free',pricePaise:0,description:null,interval:'month',swipeLimit:5,interestLimit:3,canSeeWhoLiked:false,adsVisible:true,canRewindSwipe:false,published:true,popular:false,position:0};
const membership=(plan:Plan,expiresAt:string|null=null):Membership=>({current:{plan,expiresAt,startsAt:null,lastGrant:null},memberSince:'2026-01-01T00:00:00Z',history:[],nextPage:null});

afterEach(() => {browseCache.invalidate('trust/me','membership');jest.restoreAllMocks();});

it('opens Discover on the first tap and provides separate trust actions', async () => {
  const feed = jest.spyOn(matching,'feed');
  jest.spyOn(matching,'matches').mockResolvedValue([
    {id:'missing-peer', createdAt:'2026-01-02'} as Match,
    {id:'match', createdAt:'2026-01-01', receiver:{id:'peer', name:'Valid peer', roleSchema:null, profileData:null}},
  ]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/membership')?membership(free):{commitment:'Full time',assets:[]}) as never);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test',isVerified:true});
  const navigation = {navigate:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  await act(async () => {tree = renderer.create(<HomeScreen navigation={navigation}/>);});
  expect(tree.root.findAll(node => node.props.children === 'Valid peer').length).toBeGreaterThan(0);
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Trust score').some(node=>node.props.accessibilityValue?.now===67)).toBe(true);
  expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Identity verified').length).toBeGreaterThan(0);
  const button = (label:string) => tree.root.find(node =>
    node.props.accessibilityLabel === label && typeof node.props.onPress === 'function');
  await act(async () => button('Search Discover').props.onPress());
  expect(navigation.navigate).toHaveBeenLastCalledWith('Discover',{focusSearch:true});
  await act(async () => button('Unlock Matches').props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('Discover');
  expect(feed).not.toHaveBeenCalled();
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
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/membership')?membership(plan):{commitment:null,assets:[]}) as never);
  const navigation={navigate:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<HomeScreen navigation={navigation}/>);});
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Unlock Matches')).toHaveLength(0);
    expect(tree.root.findAll(node=>node.props.children==='Potential Matches Are Waiting')).toHaveLength(0);
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Search Discover').length).toBeGreaterThan(0);
  }finally{if(tree)await act(async()=>tree.unmount());}
});
