import React from 'react';
import renderer,{act} from 'react-test-renderer';
import MatchesScreen from '../src/screens/MatchesScreen';
import {matching} from '../src/services/matching';
import {browseCache} from '../src/services/browseCache';

const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({
  useNavigation:()=>({navigate:mockNavigate}),
  useFocusEffect:(effect:()=>void)=>require('react').useEffect(effect,[effect]),
}));
jest.mock('../src/components/Screen',()=>({children}:{children:React.ReactNode})=>children);
jest.mock('../src/components/MainHeader',()=> 'MainHeader');
jest.mock('../src/components/DiscoverCard',()=> 'DiscoverCard');
jest.mock('../src/components/PeopleFilters',()=>({PeopleFilters:'PeopleFilters'}));
jest.mock('../src/services/capabilities',()=>({useCommunityAvailable:()=>false}));
jest.mock('../src/services/planAccess',()=>({
  ...jest.requireActual('../src/services/planAccess'),
  usePlanUsage:()=>({usage:null}),
}));

afterEach(()=>{browseCache.invalidate('matches');jest.restoreAllMocks();mockNavigate.mockClear();});

it('shows an illustrated filtered-empty state and restores matches when filters are cleared',async()=>{
  jest.spyOn(matching,'matches').mockResolvedValue([{id:'match',createdAt:'2026-01-01',receiver:{id:'peer',name:'Test peer',roleSchema:null,profileData:null}}]);
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<MatchesScreen/>);});
    const filter=tree.root.findAll(node=>node.type===('PeopleFilters' as any))[0];
    await act(async()=>filter.props.onApply({search:'unrelated'}));
    expect(tree.root.findAll(node=>node.props.children==='No matches found').length).toBeGreaterThan(0);
    expect(tree.root.findAll(node=>node.props.children==='0 of 1').length).toBeGreaterThan(0);
    const clear=tree.root.findAll(node=>node.props.accessibilityLabel==='Clear search and filters'&&typeof node.props.onPress==='function')[0];
    await act(async()=>clear.props.onPress());
    expect(tree.root.findAll(node=>node.props.children==='No matches found')).toHaveLength(0);
    expect(tree.root.findAll(node=>node.type===('DiscoverCard' as any)).length).toBeGreaterThan(0);
  }finally{if(tree)await act(async()=>tree.unmount());}
});

it('offers Discover when there are no mutual matches',async()=>{
  jest.spyOn(matching,'matches').mockResolvedValue([]);
  let tree!:renderer.ReactTestRenderer;
  try{
    await act(async()=>{tree=renderer.create(<MatchesScreen/>);});
    expect(tree.root.findAll(node=>node.props.children==='No matches yet').length).toBeGreaterThan(0);
    const discover=tree.root.findAll(node=>node.props.accessibilityLabel==='Discover people'&&typeof node.props.onPress==='function')[0];
    await act(async()=>discover.props.onPress());
    expect(mockNavigate).toHaveBeenCalledWith('MainTabNavigator',{screen:'Discover'});
  }finally{if(tree)await act(async()=>tree.unmount());}
});
