import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../src/services/api';
import {BrowseCache, browseCache} from '../src/services/browseCache';
import {matching} from '../src/services/matching';

const originalFetch = global.fetch;
const response = (body: unknown) => new Response(JSON.stringify(body), {status: 200});
const page = {items: [], nextCursor: null};

beforeEach(async () => {
  await api.clearAuth();
  await api.saveToken('test-token');
  browseCache.start('founder');
});
afterEach(() => {global.fetch = originalFetch; jest.restoreAllMocks();});

test('warm Home, Discover, Matches and Profile share reads, while pull-to-refresh and writes fetch current data', async () => {
  const transport = jest.fn(async (url: RequestInfo | URL) => {
    const path = String(url);
    if (path.includes('/feed?')) return response(page);
    if (path.endsWith('/matches')) return response([]);
    if (path.endsWith('/users/me')) return response({id: 'founder', name: 'Tester'});
    return response({matched: false});
  });
  global.fetch = transport;
  const home = () => Promise.all([api.refreshUser(), matching.feed(), matching.matches()]);
  await Promise.all([home(), matching.feed(), matching.matches(), api.refreshUser()]);
  expect(transport).toHaveBeenCalledTimes(3);
  await home(); await matching.feed(); await matching.matches(); await api.refreshUser();
  expect(transport).toHaveBeenCalledTimes(3);
  await matching.feed(null, true);
  expect(transport).toHaveBeenCalledTimes(4);
  await matching.interact('pass', 'candidate');
  await home();
  expect(transport).toHaveBeenCalledTimes(7);
  await matching.answers([{roleModuleId: 'require', value: 'seed'}]);
  await home();
  expect(transport).toHaveBeenCalledTimes(11);
});

test('filtered pages send the experience bands on every request and preserve the unfiltered cache', async () => {
  const transport = jest.fn().mockImplementation(async () => response(page));
  global.fetch = transport;
  await matching.feed();
  await matching.feed(null, false, '1-2,10-plus');
  await matching.feed('next', false, '1-2,10-plus');
  await matching.feed();
  expect(transport.mock.calls.map(([url]) => String(url).split('?')[1])).toEqual([
    'limit=20','limit=20&experienceBands=1-2%2C10-plus','limit=20&cursor=next&experienceBands=1-2%2C10-plus',
  ]);
});

test('a feed refresh reuses a validated list without transferring its photos again', async () => {
  const changed = {...page, nextCursor: 'new-page'};
  const transport = jest.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(page), {headers: {etag: '"one"'}}))
    .mockResolvedValueOnce(new Response(null, {status: 304}))
    .mockResolvedValueOnce(new Response(JSON.stringify(changed), {headers: {etag: '"two"'}}));
  global.fetch = transport;
  const first = await matching.feed();
  expect(await matching.feed(null, true)).toBe(first);
  expect(transport.mock.calls[1][1].headers.get('If-None-Match')).toBe('"one"');
  expect(transport.mock.calls[1][1].headers.get('Authorization')).toBe('Bearer test-token');
  browseCache.invalidate('feed');
  expect(await matching.feed()).toEqual(changed);
  expect(transport.mock.calls[2][1].headers.has('If-None-Match')).toBe(false);
});

test('expired lists stay readable during failed refresh; refresh succeeds on retry', async () => {
  let now = 1000000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  const transport = jest.fn().mockResolvedValueOnce(response(page)).mockRejectedValueOnce(new TypeError('Network request failed'))
    .mockResolvedValueOnce(response({...page, nextCursor: 'next'}));
  global.fetch = transport;
  await matching.feed();
  now += 61000;
  await expect(matching.feed()).rejects.toThrow('Network');
  expect(browseCache.peek('feed')).toEqual(page);
  await expect(matching.feed()).resolves.toMatchObject({nextCursor: 'next'});
});

test('a restarted session restores only its own bounded, recent list snapshots', async () => {
  await browseCache.read('feed', async () => page);
  await browseCache.read('matches', async () => []);
  const restored = new BrowseCache();
  await restored.restore('founder');
  expect(restored.peek('feed')).toEqual(page);
  expect(restored.peek('matches')).toEqual([]);
  const other = new BrowseCache();
  await other.restore('investor');
  expect(other.peek('feed')).toBeUndefined();
  await api.logout();
  expect(await AsyncStorage.getItem('@match/browse/v1/feed')).toBeNull();
  expect(browseCache.peek('matches')).toBeUndefined();
});

test('a late read cannot repopulate the cache after a swipe or account switch', async () => {
  let resolve!: (value: typeof page) => void;
  const pending = browseCache.read('feed', () => new Promise<typeof page>(done => {resolve = done;}));
  await Promise.resolve();
  browseCache.invalidate('feed');
  resolve(page);
  await expect(pending).rejects.toThrow();
  expect(browseCache.peek('feed')).toBeUndefined();
});

test('background hydration never restores a list invalidated during the disk read', async () => {
  const cache = new BrowseCache();
  const snapshot = JSON.stringify({owner: 'member', time: Date.now(), value: page});
  let finish!: () => void;
  jest.spyOn(AsyncStorage, 'multiGet').mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve([['@match/browse/v1/feed', snapshot]]);
  }));
  const reading = cache.restore('member');
  cache.invalidate('feed');
  finish();
  await reading;
  expect(cache.peek('feed')).toBeUndefined();
});
