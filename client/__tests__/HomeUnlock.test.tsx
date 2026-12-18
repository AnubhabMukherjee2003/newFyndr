import React from 'react';
import renderer, {act} from 'react-test-renderer';
import HomeScreen from '../src/screens/HomeScreen';
import api from '../src/services/api';
import {matching, type Match} from '../src/services/matching';

jest.mock('../src/components/Screen', () => ({children}: {children: React.ReactNode}) => children);
jest.mock('../src/components/MainHeader', () => 'MainHeader');
jest.mock('../src/services/capabilities', () => ({useCommunityAvailable: () => true}));
jest.mock('@react-navigation/native', () => ({useFocusEffect: (effect: () => void) => require('react').useEffect(effect,[effect])}));

afterEach(() => jest.restoreAllMocks());

it('opens Discover on the first tap and provides separate trust actions', async () => {
  const feed = jest.spyOn(matching,'feed');
  jest.spyOn(matching,'matches').mockResolvedValue([
    {id:'missing-peer', createdAt:'2026-01-02'} as Match,
    {id:'match', createdAt:'2026-01-01', receiver:{id:'peer', name:'Valid peer', roleSchema:null, profileData:null}},
  ]);
  jest.spyOn(api,'getUser').mockResolvedValue(null);
  jest.spyOn(api,'refreshUser').mockResolvedValue({id:'viewer',fullName:'Viewer',email:'viewer@example.test'});
  const navigation = {navigate:jest.fn()};
  let tree!:renderer.ReactTestRenderer;
  await act(async () => {tree = renderer.create(<HomeScreen navigation={navigation}/>);});
  expect(tree.root.findAll(node => node.props.children === 'Valid peer').length).toBeGreaterThan(0);
  const button = (label:string) => tree.root.find(node =>
    node.props.accessibilityLabel === label && typeof node.props.onPress === 'function');
  await act(async () => button('Unlock Matches').props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('Discover');
  expect(feed).not.toHaveBeenCalled();
  await act(async () => button('Add commitment level').props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('EditProfileScreen', {section:'commitment'});
  await act(async () => button('Record intro video').props.onPress());
  expect(navigation.navigate).toHaveBeenCalledWith('RecordIntroVideoScreen');
  await act(async () => button('Add government ID').props.onPress());
  expect(tree.root.findAll(node => node.props.children === 'Identity verification is coming soon.').length).toBeGreaterThan(0);
  await act(async () => tree.unmount());
});
