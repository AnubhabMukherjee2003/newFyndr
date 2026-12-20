import {ChatOutbox, mergeChatMessages, type ChatMessage} from '../src/services/chatOutbox';

const saved = (local: ChatMessage, id = 'server-id'): ChatMessage => ({
  ...local, id, status: undefined, sendError: undefined,
});
const tick = async () => {await Promise.resolve(); await Promise.resolve(); await Promise.resolve();};

test('shows every queued message immediately and sends in order', async () => {
  let release!: (row: ChatMessage) => void;
  const send = jest.fn().mockImplementationOnce(() => new Promise(resolve => {release = resolve;}))
    .mockImplementationOnce(async () => saved(outbox.snapshot('peer')[1].message, 'second-id'));
  const outbox = new ChatOutbox(send);
  outbox.enqueue('peer', 'First');
  outbox.enqueue('peer', 'Second');
  expect(outbox.snapshot('peer').map(row => row.message.body)).toEqual(['First', 'Second']);
  expect(outbox.snapshot('peer').every(row => row.message.status === 'pending')).toBe(true);
  expect(send).toHaveBeenCalledTimes(1);
  release(saved(outbox.snapshot('peer')[0].message));
  await tick();
  expect(send).toHaveBeenCalledTimes(2);
  expect(outbox.snapshot('peer').map(row => row.message.id)).toEqual(['server-id', 'second-id']);
});

test('a failed message remains visible and retry reuses the original client key', async () => {
  const send = jest.fn().mockRejectedValueOnce(new Error('Network request failed'))
    .mockImplementationOnce(async () => saved(outbox.snapshot('peer')[0].message));
  const outbox = new ChatOutbox(send);
  outbox.enqueue('peer', 'Hello');
  await tick();
  const failed = outbox.snapshot('peer')[0].message;
  expect(failed.status).toBe('failed');
  outbox.retry('peer', failed.clientKey!);
  expect(outbox.snapshot('peer')[0].message.status).toBe('pending');
  await tick();
  expect(send.mock.calls[1][1]).toBe(send.mock.calls[0][1]);
  expect(outbox.snapshot('peer')[0].message.status).toBeUndefined();
});

test('socket history can acknowledge a pending message before POST finishes', async () => {
  let reject!: (error: Error) => void;
  const outbox = new ChatOutbox(() => new Promise((_resolve, fail) => {reject = fail;}));
  outbox.enqueue('peer', 'Hello');
  const local = outbox.snapshot('peer')[0].message;
  const server = {...saved(local), readAt: '2026-01-01T00:00:00.000Z'};
  expect(mergeChatMessages([local], [server])).toEqual([server]);
  expect(mergeChatMessages([server], [local])).toEqual([server]);
  outbox.acknowledge('peer', [server]);
  reject(new Error('Response lost'));
  await tick();
  expect(outbox.snapshot('peer')).toHaveLength(0);
  expect(mergeChatMessages([server], [{...server, readAt: null}])[0].readAt).toBe(server.readAt);
});

test('keeps file metadata visible and retries the same attachment payload', async () => {
  const send = jest.fn().mockRejectedValueOnce(new Error('Offline'))
    .mockImplementationOnce(async () => saved(outbox.snapshot('peer')[0].message));
  const outbox = new ChatOutbox(send);
  const file = {name: 'file.pdf', type: 'application/pdf', uri: 'content://file'};
  outbox.enqueue('peer', '', file);
  const first = outbox.snapshot('peer')[0].message;
  expect(first.attachment?.filename).toBe(file.name);
  await tick();
  outbox.retry('peer', first.clientKey!);
  await tick();
  const fields = (data: FormData) => (data as unknown as {_parts: unknown[]})._parts;
  expect(fields(send.mock.calls[0][1])).toEqual(fields(send.mock.calls[1][1]));
  expect(outbox.snapshot('peer')[0].file).toBeUndefined();
});

test('session reset cancels an active send and does not dispatch queued messages', async () => {
  const send = jest.fn((_peer: string, _payload: string | FormData, signal: AbortSignal) =>
    new Promise<ChatMessage>((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))));
  const outbox = new ChatOutbox(send);
  outbox.enqueue('peer', 'First');
  outbox.enqueue('peer', 'Second');
  outbox.reset();
  await tick();
  expect(send.mock.calls[0][2].aborted).toBe(true);
  expect(send).toHaveBeenCalledTimes(1);
  expect(outbox.snapshot('peer')).toHaveLength(0);
});

test('a stalled request becomes retryable after the send timeout', async () => {
  jest.useFakeTimers();
  const outbox = new ChatOutbox((_peer, _payload, signal) =>
    new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(Error('aborted')))));
  try {
    outbox.enqueue('peer', 'Hello');
    await jest.advanceTimersByTimeAsync(30_000);
    expect(outbox.snapshot('peer')[0].message.status).toBe('failed');
  } finally {
    outbox.reset();
    jest.useRealTimers();
  }
});
