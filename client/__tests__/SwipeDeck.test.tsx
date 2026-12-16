import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Animated} from 'react-native';
import SwipeDeck, { Profile } from '../src/components/SwipeDeck';

const data: Profile[] = [
  { id: '1', name: 'Test User', role: 'CEO', industry: 'SaaS', image: 1 as any, matchPercent: 80, likedYou: true },
];

it('calls onSwipeRight when Like is pressed', async () => {
  const onSwipeRight = jest.fn();
  const timing = jest.spyOn(Animated, 'timing').mockReturnValue({start: callback => callback?.({finished: true}), stop: jest.fn(), reset: jest.fn()} as any);
  let tree: renderer.ReactTestRenderer;
  await act(async () => { tree = renderer.create(<SwipeDeck data={data} onSwipeRight={onSwipeRight} />); });
  const likeBtn = tree!.root.find(node => node.props?.accessibilityLabel === 'Like');
  await act(async () => { likeBtn.props.onPress(); });
  expect(onSwipeRight).toHaveBeenCalledWith(data[0]);
  await act(async () => tree!.unmount());
  timing.mockRestore();
});


it('leaves advancement to Discover and only offers supported actions', async () => {
  const other = {...data[0], id: '2', name: 'Next profile'};
  const pass = jest.fn();
  const timing = jest.spyOn(Animated, 'timing').mockReturnValue({
    start: callback => callback?.({finished: true}), stop: jest.fn(), reset: jest.fn(),
  } as any);
  let tree: renderer.ReactTestRenderer;
  try {
    await act(async () => {
      tree = renderer.create(<SwipeDeck data={[data[0], other]} controlledIndex={0} onSwipeLeft={pass}/>);
    });
    const pressPass = () => tree!.root.find(node => node.props.accessibilityLabel === 'Pass').props.onPress();
    expect(tree!.root.findAll(node => node.props.accessibilityLabel === 'Super Like')).toHaveLength(0);
    await act(async () => pressPass());
    await act(async () => pressPass());
    expect(pass.mock.calls.map(([person]) => person.id)).toEqual(['1', '1']);
    await act(async () => tree!.update(<SwipeDeck data={[other]} controlledIndex={0} onSwipeLeft={pass}/>));
    await act(async () => pressPass());
    expect(pass).toHaveBeenLastCalledWith(other);
  } finally {
    if (tree!) await act(async () => tree.unmount());
    timing.mockRestore();
  }
});
