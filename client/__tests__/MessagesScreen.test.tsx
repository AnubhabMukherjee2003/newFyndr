import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {TextInput, Text} from 'react-native';
import MessagesScreen from '../src/screens/MessagesScreen';
import api from '../src/services/api';
import {matching} from '../src/services/matching';

jest.mock('../src/components/Screen', () => 'Screen');
jest.mock('../src/services/chatSocket', () => ({watchChat: () => () => {}}));
jest.mock('@react-navigation/native', () => ({useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback])}));

it('clears the composer on tap, shows the pending bubble, and retries in place', async () => {
  const peer = 'test-peer';
  api.chatOutbox.reset();
  jest.spyOn(matching, 'publicProfile').mockResolvedValue({id: peer, name: 'Peer', profileData: {}, roleSchema: null});
  let reject!: (error: Error) => void;
  const send = jest.spyOn(api, 'request')
    .mockImplementationOnce(() => new Promise((_resolve, fail) => {reject = fail;}))
    .mockImplementationOnce(async () => {
      const row = api.chatOutbox.snapshot(peer)[0].message;
      return {...row, id: 'server', status: undefined} as any;
    });
  let tree!: renderer.ReactTestRenderer;
  try {
    await act(async () => {tree = renderer.create(<MessagesScreen navigation={{} as never}
      route={{name: 'MessagesScreen', key: 'chat', params: {peer, name: 'Peer'}}}/>);});
    const input = () => tree.root.findAllByType(TextInput).find(node => node.props.accessibilityLabel === 'Message')!;
    const press = (label: string) => tree.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0].props.onPress();
    const has = (label: string) => tree.root.findAll(node => node.props.accessibilityLabel === label).length > 0;
    await act(async () => input().props.onChangeText('Hello'));
    await act(async () => press('Send message'));
    expect(input().props.value).toBe('');
    expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Hello')).toBe(true);
    expect(has('Sending')).toBe(true);
    await act(async () => reject(new Error('Offline')));
    expect(has('Retry message')).toBe(true);
    await act(async () => press('Retry message'));
    expect(has('Sent')).toBe(true);
    expect(tree.root.findAllByType(Text).filter(node => node.props.children === 'Hello')).toHaveLength(1);
    expect(send.mock.calls[1][1]?.body).toBe(send.mock.calls[0][1]?.body);
  } finally {
    if (tree) await act(async () => tree.unmount());
    api.chatOutbox.reset();
    jest.restoreAllMocks();
  }
});
