import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import UserDetailScreen from '../src/screens/UserDetailScreen';
import {feedProfileParams, matching, type FeedItem, type Match} from '../src/services/matching';
import api from '../src/services/api';
import {browseCache} from '../src/services/browseCache';

jest.mock('../src/components/MainHeader', () => 'MainHeader');
jest.mock('../src/components/Screen', () => 'Screen');
jest.mock('../src/services/capabilities',()=>({useCommunityAvailable:()=>true}));
jest.mock('react-native-safe-area-context',()=>({SafeAreaView:'SafeAreaView'}));

jest.mock('@react-navigation/native', () => ({...jest.requireActual('@react-navigation/native'), useNavigation: () => ({}), useFocusEffect:(effect:()=>void)=>require('react').useEffect(effect,[effect])}));

beforeEach(()=>{jest.spyOn(matching,'matches').mockResolvedValue([]);});
afterEach(() => {browseCache.invalidate('entitlements','matches','person/person');jest.restoreAllMocks();});

it.each([
  [null, 'No match score yet'], [0, '0% match'], [1, '100% match'],
] as const)('preserves the feed score %s when opening an empty public profile', async (score, expected) => {
  const role = {id: 'target', roleName: 'Investor'};
  const candidate = {id: 'person', name: 'Test member', role, profileData: {}};
  const item: FeedItem = {candidate, score, coverage: score === null ? 0 : 1, matchTier: score === null ? 'BASE' : 'SCORED'};
  jest.spyOn(matching, 'publicProfile').mockResolvedValue({...candidate, roleSchema: role});
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/entitlements')?{planId:'free',planName:'Free',swipesRemaining:5,interestsRemaining:3,matchesRemaining:2,resetAt:new Date(Date.now()+3600000).toISOString()}:{}) as never);
  let tree: renderer.ReactTestRenderer;
  await act(async () => {tree = renderer.create(<UserDetailScreen navigation={{} as never} route={{key: 'profile', name: 'UserDetailScreen', params: feedProfileParams(item)}}/>);});
  const text = tree!.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));
  if (score === null) expect(text.some(value => value.includes(expected))).toBe(true);
  else expect(tree!.root.findByProps({accessibilityLabel: expected})).toBeDefined();
  expect(text).toContain('This member hasn’t shared additional profile details yet.');
  expect(text).not.toContain('Primary domain');
  expect(text).toContain('Investor');
  await act(async () => tree!.unmount());
});

const role={id:'target',roleName:'Investor'};
const person={id:'person',name:'Test member',profileData:{},roleSchema:role};
const makeRoute=(params:Record<string,unknown>)=>({key:'detail',name:'UserDetailScreen' as const,params:{personId:person.id,...params}});
function mockProfile(){
  jest.spyOn(matching,'publicProfile').mockResolvedValue(person);
  jest.spyOn(api,'request').mockImplementation(endpoint=>Promise.resolve(endpoint.endsWith('/entitlements')
    ?{planId:'free',planName:'Free',swipesRemaining:5,interestsRemaining:3,matchesRemaining:2,resetAt:new Date(Date.now()+3600000).toISOString()}
    :{commitment:'Full time',assets:[{slot:'intro'}]}) as never);
}
const button=(tree:renderer.ReactTestRenderer,label:string)=>tree.root.find(node=>node.props.accessibilityLabel===label&&typeof node.props.onPress==='function');

it('opens chat for a confirmed mutual match and retains the correct score and trust actions',async()=>{
  mockProfile();
  const match:Match={id:'match',receiver:person,score:.75,coverage:1,matchTier:'SCORED',createdAt:'2026-12-20'};
  jest.mocked(matching.matches).mockResolvedValue([match]);
  const nav={navigate:jest.fn(),popTo:jest.fn(),goBack:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<UserDetailScreen navigation={nav as never} route={makeRoute({fromFeed:false})}/>);});
    expect(tree.root.findByProps({accessibilityLabel:'75% match'})).toBeDefined();
    await act(async()=>button(tree,'Open chat').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('MessagesScreen',{peer:person.id,name:person.name});
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Like')).toHaveLength(0);
    expect(button(tree,'Watch introduction')).toBeDefined();
    expect(button(tree,'Trust profile & documents')).toBeDefined();
  }finally{if(tree)await act(async()=>tree.unmount());}
});

it('explains an unmatched profile and directs the member to edit their own preferences',async()=>{
  mockProfile();
  const nav={navigate:jest.fn(),popTo:jest.fn(),goBack:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<UserDetailScreen navigation={nav as never} route={makeRoute({score:null,matchTier:'BASE'})}/>);});
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Open chat')).toHaveLength(0);
    await act(async()=>button(tree,'How the match score works').props.onPress());
    expect(tree.root.findAllByType(Text).some(node=>String(node.props.children).includes('What you’re looking for'))).toBe(true);
    await act(async()=>button(tree,'Edit my profile').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('EditProfileScreen');
    await act(async()=>button(tree,'How to connect').props.onPress());
    expect(tree.root.findAllByType(Text).some(node=>String(node.props.children).includes('Chat becomes available'))).toBe(true);
    await act(async()=>button(tree,'Got it').props.onPress());
    await act(async()=>button(tree,'Browse Discover').props.onPress());
    expect(nav.popTo).toHaveBeenCalledWith('MainTabNavigator',{screen:'Discover'});
  }finally{if(tree)await act(async()=>tree.unmount());}
});

it('enables chat immediately when a Like returns a confirmed mutual match',async()=>{
  mockProfile();
  jest.spyOn(matching,'interact').mockResolvedValue({matched:true,counted:true});
  const nav={navigate:jest.fn(),popTo:jest.fn(),goBack:jest.fn(),isFocused:()=>true};
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<UserDetailScreen navigation={nav as never} route={makeRoute({fromFeed:true,score:null,matchTier:'BASE'})}/>);});
    await act(async()=>button(tree,'Like').props.onPress());
    expect(matching.interact).toHaveBeenCalledWith('like',person.id);
    await act(async()=>button(tree,'Chat with your match').props.onPress());
    expect(nav.navigate).toHaveBeenCalledWith('MessagesScreen',{peer:person.id,name:person.name});
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Like')).toHaveLength(0);
  }finally{if(tree)await act(async()=>tree.unmount());}
});

it('shows a pending status and keeps chat unavailable while mutual likes are queued',async()=>{
  mockProfile();
  jest.spyOn(matching,'interact').mockResolvedValue({matched:false,counted:true,pendingMatch:true});
  const nav={navigate:jest.fn(),popTo:jest.fn(),goBack:jest.fn(),isFocused:()=>true};
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<UserDetailScreen navigation={nav as never} route={makeRoute({fromFeed:true})}/>);});
    await act(async()=>button(tree,'Like').props.onPress());
    expect(tree.root.findAll(node=>node.props.accessibilityLabel==='Open chat')).toHaveLength(0);
    await act(async()=>button(tree,'OK').props.onPress());
    expect(tree.root.findAllByType(Text).some(node=>node.props.children==='Match pending')).toBe(true);
    expect(button(tree,'Continue browsing')).toBeDefined();
  }finally{if(tree)await act(async()=>tree.unmount());}
});
