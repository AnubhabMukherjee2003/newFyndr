import api from '../src/services/api';
import type {User} from '../src/services/api';

let mockBridge: {
  getToken: jest.Mock;
  getRegistration: jest.Mock;
  setRegistration: jest.Mock;
  clearRegistration: jest.Mock;
} | undefined;

jest.mock('../src/services/pushNotifications', () => ({
  pushBridge: () => mockBridge,
  requestPushPermission: async () => true,
  clearPushRegistration: async () => await mockBridge?.clearRegistration() ?? null,
}));

const originalFetch = global.fetch;
const registrationToken = 'test-fcm-registration-token';
const response = () => new Response(null, {status: 204});

async function signIn(id: string) {
  await api.saveUser({id, name: 'Test member'} as User);
  await api.saveToken('bearer-' + id);
}

beforeEach(async () => {
  mockBridge = undefined;
  await api.clearAuth();
  let registration: {owner: string | null; token: string | null} = {owner: null, token: null};
  mockBridge = {
    getToken: jest.fn(async () => registrationToken),
    getRegistration: jest.fn(async () => registration),
    setRegistration: jest.fn(async (owner, token) => {registration = {owner, token};}),
    clearRegistration: jest.fn(async () => {
      const token = registration.token;
      registration = {owner: null, token: null};
      return token;
    }),
  };
  global.fetch = jest.fn(async () => response());
  await signIn('a');
});

afterEach(async () => {
  await api.clearAuth();
  mockBridge = undefined;
  global.fetch = originalFetch;
});

test('registers once per token and revokes the signed-in device on logout', async () => {
  await Promise.all([api.syncPushDevice(), api.syncPushDevice()]);
  await api.syncPushDevice();
  const transport = global.fetch as jest.Mock;
  expect(transport).toHaveBeenCalledTimes(1);
  expect(transport.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer bearer-a');
  expect(JSON.parse(transport.mock.calls[0][1].body)).toEqual({token: registrationToken});
  expect(mockBridge!.setRegistration).toHaveBeenCalledWith('a', registrationToken);
  await api.logout();
  expect(mockBridge!.clearRegistration).toHaveBeenCalled();
  expect(transport.mock.calls[1][1]).toMatchObject({
    method: 'DELETE', headers: {Authorization: 'Bearer bearer-a'}, body: JSON.stringify({token: registrationToken}),
  });
});

test('a late registration cannot attach the device to an account that signed out', async () => {
  let resolveRequest!: (value: Response) => void;
  let requestStarted!: () => void;
  const started = new Promise<void>(resolve => {requestStarted = resolve;});
  const transport = jest.fn()
    .mockImplementationOnce(() => {
      requestStarted();
      return new Promise<Response>(resolve => {resolveRequest = resolve;});
    })
    .mockImplementation(async () => response());
  global.fetch = transport;
  const old = api.syncPushDevice();
  await started;
  await api.logout();
  await signIn('b');
  const next = api.syncPushDevice();
  resolveRequest(response());
  await Promise.all([old, next]);
  expect(mockBridge!.setRegistration).toHaveBeenCalledTimes(1);
  expect(mockBridge!.setRegistration).toHaveBeenCalledWith('b', registrationToken);
});
