import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { watchChat } from '../src/services/chatSocket';

jest.mock('socket.io-client', () => ({io: jest.fn()}));
jest.mock('../src/services/api', () => ({baseUrl: 'http://localhost', getToken: async () => 'test-access'}));

function mockConnection() {
  const handlers = new Map<string, (payload?: unknown) => void>();
  const socket = {
    connected: false, active: false,
    on: (name: string, callback: (payload?: unknown) => void) => handlers.set(name, callback),
    connect: jest.fn(), disconnect: jest.fn(), removeAllListeners: () => handlers.clear(),
  };
  (io as jest.Mock).mockReturnValue(socket);
  return {socket, emit: (event: string, data?: unknown) => handlers.get(event)?.(data)};
}

afterEach(() => {jest.useRealTimers(); jest.restoreAllMocks();});

it('reconciles immediately for the open peer, coalesces changes and idles while connected', async () => {
  jest.useFakeTimers();
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({remove: jest.fn()});
  const {socket, emit} = mockConnection();
  let release!: () => void;
  const refresh = jest.fn().mockImplementationOnce(() => new Promise<void>(resolve => { release = resolve; }))
    .mockResolvedValue(undefined);
  const stop = watchChat(refresh, 'peer');
  socket.connected = true;
  emit('connect');
  emit('chat:changed', {peerId: 'peer'});
  release();
  await jest.advanceTimersByTimeAsync(12000);
  expect(refresh).toHaveBeenCalledTimes(2);
  emit('chat:changed', {peerId: 'other'});
  expect(refresh).toHaveBeenCalledTimes(2);
  emit('chat:changed', {peerId: 'peer'});
  expect(refresh).toHaveBeenCalledTimes(3);
  stop();
  emit('chat:changed', {peerId: 'peer'});
  await jest.advanceTimersByTimeAsync(12000);
  expect(refresh).toHaveBeenCalledTimes(3);
  expect(socket.disconnect).toHaveBeenCalled();
});

it('reads missed updates while disconnected and catches up on reconnect', async () => {
  jest.useFakeTimers();
  const {socket, emit} = mockConnection();
  const refresh = jest.fn().mockResolvedValue(undefined);
  const stop = watchChat(refresh);
  await jest.advanceTimersByTimeAsync(6000);
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(socket.connect).toHaveBeenCalledTimes(2);
  socket.connected = true;
  emit('connect');
  await jest.advanceTimersByTimeAsync(6000);
  expect(refresh).toHaveBeenCalledTimes(3);
  stop();
});

it('reconciles notification events and checks older servers while the socket is connected', async () => {
  jest.useFakeTimers();
  const {socket,emit} = mockConnection();
  const refresh = jest.fn().mockResolvedValue(undefined);
  const stop = watchChat(refresh,undefined,true);
  socket.connected = true;
  await jest.advanceTimersByTimeAsync(0);
  emit('notice:changed');
  await jest.advanceTimersByTimeAsync(0);
  expect(refresh).toHaveBeenCalledTimes(2);
  await jest.advanceTimersByTimeAsync(15000);
  expect(refresh).toHaveBeenCalledTimes(3);
  stop();
  await jest.advanceTimersByTimeAsync(15000);
  expect(refresh).toHaveBeenCalledTimes(3);
});

it('forwards a role matching change to the shared foreground listener', async () => {
  jest.useFakeTimers();
  const {emit} = mockConnection();
  const refresh = jest.fn().mockResolvedValue(undefined);
  const changed = jest.fn();
  const stop = watchChat(refresh, undefined, true, changed);
  emit('matching:changed', {peerId:'changed-member'});
  expect(changed).toHaveBeenCalledWith('changed-member');
  stop();
  emit('matching:changed', {peerId:'changed-member'});
  expect(changed).toHaveBeenCalledTimes(1);
});
