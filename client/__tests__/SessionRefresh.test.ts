import api from '../src/services/api';

const transport = global.fetch;
const path = '/api/users/me';
const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), {status});
beforeEach(async () => { await api.clearAuth(); await api.saveToken('old'); });
afterEach(() => { global.fetch = transport; api.onSessionExpired = undefined; });

test('concurrent expired requests share a cookie refresh and retry with the new bearer', async () => {
  let refreshes = 0;
  const fetch = jest.fn(async (url, options) => {
    expect(options.credentials).toBe('include');
    if (String(url).endsWith('/auth/refresh')) {
      refreshes++;
      expect(options.headers.has('Authorization')).toBe(false);
      return reply(200, {accessToken: 'fresh'});
    }
    return options.headers.get('Authorization') === 'Bearer fresh' ? reply(200, {id: 'user'}) : reply(401, {});
  });
  global.fetch = fetch;
  await expect(Promise.all([api.request(path), api.request(path)])).resolves.toEqual([{id: 'user'}, {id: 'user'}]);
  expect(refreshes).toBe(1);
  expect(await api.getToken()).toBe('fresh');
});

test('missing refresh cookie ends the session without retrying login', async () => {
  api.onSessionExpired = jest.fn();
  global.fetch = jest.fn().mockResolvedValueOnce(reply(401, {})).mockResolvedValueOnce(reply(400, {error: 'Refresh token is required'}));
  await expect(api.request(path)).rejects.toThrow();
  expect(await api.getToken()).toBeNull();
  expect(api.onSessionExpired).toHaveBeenCalledTimes(1);
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('a temporary refresh outage preserves the session', async () => {
  global.fetch = jest.fn().mockResolvedValueOnce(reply(401, {})).mockResolvedValueOnce(reply(503, {}));
  await expect(api.request(path)).rejects.toThrow();
  expect(await api.getToken()).toBe('old');
});
