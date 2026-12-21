import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {FlatList} from 'react-native';
import DiscoverScreen from '../src/screens/DiscoverScreen';
import SwipeDeck from '../src/components/SwipeDeck';
import {browseCache} from '../src/services/browseCache';
import {matching, type FeedPage} from '../src/services/matching';

jest.mock('../src/components/Screen', () => ({children}: {children: React.ReactNode}) => children);
jest.mock('../src/components/MainHeader', () => 'MainHeader');
jest.mock('../src/components/PeopleFilters', () => ({PeopleFilters: 'PeopleFilters'}));
jest.mock('../src/components/SwipeDeck', () => 'SwipeDeck');
jest.mock('../src/components/NotificationCenter', () => ({useNotifications: () => ({matchingVersion: 0})}));
jest.mock('../src/services/capabilities', () => ({useCommunityAvailable: () => true}));
jest.mock('../src/services/planAccess', () => ({
  ...jest.requireActual('../src/services/planAccess'),
  usePlanUsage: () => ({usage: null, recordSwipe: jest.fn(), recordLimit: jest.fn(), refresh: jest.fn()}),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({}),
  useIsFocused: () => true,
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));

it('keeps the default swipe deck outside a scrolling list and retains the scrollable grid', async () => {
  const page: FeedPage = {
    items: ['First profile', 'Second profile'].map((name, index) => ({
      candidate: {id: String(index), name, profileData: {}, role: {id: 'investor', roleName: 'Investor'}},
      score: 1, coverage: 1, matchTier: 'SCORED',
    })),
    nextCursor: null,
  };
  jest.spyOn(matching, 'feed').mockResolvedValue(page);
  let tree!: renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = renderer.create(<DiscoverScreen route={{key: 'discover', name: 'Discover'}} navigation={{setParams: jest.fn()} as never}/>);
    });
    const switchView = (label: string) => tree.root.find(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function');
    expect(tree.root.findAllByType(FlatList)).toHaveLength(0);
    expect(tree.root.findByType(SwipeDeck).props.data).toHaveLength(2);
    await act(async () => switchView('Switch to grid view').props.onPress());
    expect(tree.root.findAllByType(SwipeDeck)).toHaveLength(0);
    expect(tree.root.findByType(FlatList).props.numColumns).toBe(2);
    expect(tree.root.findByType(FlatList).props.onRefresh).toEqual(expect.any(Function));
    await act(async () => switchView('Switch to swipe view').props.onPress());
    expect(tree.root.findAllByType(FlatList)).toHaveLength(0);
    expect(tree.root.findByType(SwipeDeck)).toBeDefined();
  } finally {
    if (tree) await act(async () => tree.unmount());
    browseCache.invalidate('feed');
    jest.restoreAllMocks();
  }
}, 30000);
