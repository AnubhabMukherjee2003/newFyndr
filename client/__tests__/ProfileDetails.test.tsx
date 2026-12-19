import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import UserDetailScreen from '../src/screens/UserDetailScreen';
import {feedProfileParams, matching, type FeedItem} from '../src/services/matching';

jest.mock('../src/components/MainHeader', () => 'MainHeader');
jest.mock('../src/components/Screen', () => 'Screen');

jest.mock('@react-navigation/native', () => ({...jest.requireActual('@react-navigation/native'), useNavigation: () => ({})}));

afterEach(() => jest.restoreAllMocks());

it.each([
  [null, 'No match score yet'], [0, '0% match'], [1, '100% match'],
] as const)('preserves the feed score %s when opening an empty public profile', async (score, expected) => {
  const role = {id: 'target', roleName: 'Investor'};
  const candidate = {id: 'person', name: 'Test member', role, profileData: {}};
  const item: FeedItem = {candidate, score, coverage: score === null ? 0 : 1, matchTier: score === null ? 'BASE' : 'SCORED'};
  jest.spyOn(matching, 'publicProfile').mockResolvedValue({...candidate, roleSchema: role});
  let tree: renderer.ReactTestRenderer;
  await act(async () => {tree = renderer.create(<UserDetailScreen navigation={{} as never} route={{key: 'profile', name: 'UserDetailScreen', params: feedProfileParams(item)}}/>);});
  const text = tree!.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));
  if (score === null) expect(text.some(value => value.includes(expected))).toBe(true);
  else expect(tree!.root.findByProps({accessibilityLabel: expected})).toBeDefined();
  expect(text).toContain('No additional details shared yet.');
  expect(text).toContain('Investor');
  await act(async () => tree!.unmount());
});
