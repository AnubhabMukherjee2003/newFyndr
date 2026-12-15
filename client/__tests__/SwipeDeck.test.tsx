import React from 'react';
import renderer from 'react-test-renderer';
import SwipeDeck, { Profile } from '../src/components/SwipeDeck';

const data: Profile[] = [
  { id: '1', name: 'Test User', role: 'CEO', industry: 'SaaS', image: 1 as any, matchPercent: 80, likedYou: true },
];

it('calls onSwipeRight when Like is pressed', () => {
  const onSwipeRight = jest.fn();
  const tree = renderer.create(
    // @ts-ignore: image number is fine in tests via mock
    <SwipeDeck data={data} onSwipeRight={onSwipeRight} />
  );
  const likeBtn = tree.root.find(node => node.props?.accessibilityLabel === 'Like');
  likeBtn.props.onPress();
  expect(onSwipeRight).toHaveBeenCalledTimes(1);
});
