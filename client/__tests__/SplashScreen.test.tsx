import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import SplashScreen from '../src/screens/SplashScreen';
import api from '../src/services/api';
import {browseCache} from '../src/services/browseCache';

jest.mock('../src/components/Screen', () => 'Screen');

const originalFetch = global.fetch;
const saved = {id: 'member', email: 'member@example.test', fullName: 'Member',
  roleSchema: {id: 'founder', roleName: 'Founder'}};
const ok = () => new Response(JSON.stringify(saved), {status: 200});
const replace = jest.fn();
let view: renderer.ReactTestRenderer | undefined;

async function mount() {
  await act(async () => {
    view = renderer.create(<SplashScreen navigation={{replace} as never} route={{key: 'start', name: 'Splash'}}/>);
  });
}

beforeEach(async () => {
  jest.useFakeTimers();
  replace.mockClear();
  await api.clearAuth();
  await api.saveToken('token');
});
afterEach(async () => {
  await act(async () => view?.unmount());
  view = undefined;
  api.onSessionExpired = undefined;
  global.fetch = originalFetch;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('opens Home after a fresh profile even when list restoration is still pending', async () => {
  await api.saveUser(saved);
  const restore = jest.spyOn(browseCache, 'restore').mockImplementation(() => new Promise(() => {}));
  global.fetch = jest.fn().mockResolvedValue(ok());
  await mount();
  expect(restore).toHaveBeenCalledWith(saved.id);
  expect(replace).toHaveBeenCalledWith('MainTabNavigator');
});

it('uses the saved profile at the splash deadline and still expires a rejected session afterwards', async () => {
  await api.saveUser(saved);
  let finish!: (response: Response) => void;
  api.onSessionExpired = jest.fn();
  global.fetch = jest.fn().mockImplementationOnce(() => new Promise<Response>(resolve => {finish = resolve;}))
    .mockResolvedValueOnce(new Response('{}', {status: 401}));
  await mount();
  expect(replace).not.toHaveBeenCalled();
  await act(async () => {jest.advanceTimersByTime(1500);});
  expect(replace).toHaveBeenCalledWith('MainTabNavigator');
  await act(async () => {finish(new Response('{}', {status: 401}));});
  expect(api.onSessionExpired).toHaveBeenCalledTimes(1);
  expect(await api.getToken()).toBeNull();
});

it('offers retry when the profile request times out without a saved user', async () => {
  global.fetch = jest.fn((_url, options) => new Promise<Response>((_resolve, reject) => {
    options?.signal?.addEventListener('abort', () => {
      const error = new Error('Aborted');
      error.name = 'AbortError';
      reject(error);
    });
  }));
  await mount();
  await act(async () => {jest.advanceTimersByTime(8000);});
  expect(replace).not.toHaveBeenCalled();
  expect(view!.root.findAllByType(Text).some(node => node.props.children === 'Try again')).toBe(true);
  expect(await api.getToken()).toBe('token');
  global.fetch = jest.fn().mockResolvedValue(ok());
  const retry = view!.root.findAll(node => node.props.accessibilityLabel === 'Try again' && node.props.onPress)[0];
  await act(async () => retry.props.onPress());
  expect(replace).toHaveBeenCalledWith('MainTabNavigator');
});
