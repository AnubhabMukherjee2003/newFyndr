import type {SelectedFile} from './chatFiles';

export type ChatMessage = {
  id: string;
  clientKey?: string;
  body: string;
  mine: boolean;
  attachment?: {filename: string; mime: string; size: number} | null;
  createdAt: string;
  readAt: string | null;
  status?: 'pending' | 'failed';
  sendError?: string;
};

type Entry = {message: ChatMessage; caption: string; file?: SelectedFile};
type Conversation = {entries: Entry[]; running: boolean; controller?: AbortController};
type Send = (peer: string, payload: FormData | string, signal: AbortSignal) => Promise<ChatMessage>;
const empty: readonly Entry[] = [];

export const chatMessageKey = (row: ChatMessage) =>
  row.mine && row.clientKey ? 'outgoing:' + row.clientKey : row.id;

export function mergeChatMessages(old: ChatMessage[], incoming: ChatMessage[]) {
  const map = new Map(old.map(row => [chatMessageKey(row), row]));
  for (const row of incoming) {
    const key = chatMessageKey(row);
    const previous = map.get(key);
    // A server row always wins over a local placeholder. An older response
    // must also never undo a read receipt that arrived through the socket.
    if (previous && !previous.status && row.status) continue;
    map.set(key, {...row, readAt: row.readAt || previous?.readAt || null});
  }
  return [...map.values()].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

// Lives for the authenticated app session so leaving the conversation does not
// interrupt sending or lose a failed draft. Session reset cancels every queue.
export class ChatOutbox {
  private queues = new Map<string, Conversation>();
  private listeners = new Set<() => void>();

  constructor(private send: Send) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {this.listeners.delete(listener);};
  };

  snapshot = (peer: string): readonly Entry[] => this.queues.get(peer)?.entries ?? empty;

  private update(queue: Conversation, entries: Entry[]) {
    queue.entries = entries;
    this.listeners.forEach(listener => listener());
  }

  enqueue(peer: string, caption: string, file?: SelectedFile) {
    let queue = this.queues.get(peer);
    if (!queue) {
      queue = {entries: [], running: false};
      this.queues.set(peer, queue);
    }
    const clientKey = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    const message: ChatMessage = {
      id: 'local:' + clientKey, clientKey, mine: true,
      body: caption || 'Attachment: ' + file?.name,
      attachment: file ? {filename: file.name, mime: file.type, size: 0} : null,
      createdAt: new Date().toISOString(), readAt: null, status: 'pending',
    };
    this.update(queue, [...queue.entries, {message, caption, file}]);
    void this.drain(peer, queue);
  }

  retry(peer: string, clientKey: string) {
    const queue = this.queues.get(peer);
    if (!queue) return;
    const entry = queue.entries.find(item => item.message.clientKey === clientKey && item.message.status === 'failed');
    if (!entry) return;
    this.update(queue, queue.entries.map(item => item === entry
      ? {...item, message: {...item.message, status: 'pending', sendError: undefined}} : item));
    void this.drain(peer, queue);
  }

  acknowledge(peer: string, rows: ChatMessage[]) {
    const queue = this.queues.get(peer);
    if (!queue) return;
    const confirmed = new Set(rows.filter(row => row.mine && row.clientKey).map(row => row.clientKey));
    const remaining = queue.entries.filter(item => !confirmed.has(item.message.clientKey));
    if (remaining.length !== queue.entries.length) this.update(queue, remaining);
  }

  forgetDelivered(peer: string) {
    const queue = this.queues.get(peer);
    if (queue) this.update(queue, queue.entries.filter(entry => entry.message.status));
  }

  reset() {
    const queues = [...this.queues.values()];
    this.queues.clear();
    queues.forEach(queue => queue.controller?.abort());
    this.listeners.forEach(listener => listener());
  }

  private async drain(peer: string, queue: Conversation) {
    if (queue.running) return;
    queue.running = true;
    try {
      while (this.queues.get(peer) === queue) {
        const entry = queue.entries.find(item => item.message.status === 'pending');
        if (!entry) break;
        const controller = new AbortController();
        queue.controller = controller;
        const timer = setTimeout(() => controller.abort(), entry.file ? 90_000 : 30_000);
        try {
          const {caption, file, message} = entry;
          let payload: FormData | string;
          if (file) {
            payload = new FormData();
            payload.append('clientKey', message.clientKey!);
            payload.append('body', caption);
            payload.append('file', file as never);
          } else payload = JSON.stringify({body: caption, clientKey: message.clientKey});
          const saved = await this.send(peer, payload, controller.signal);
          // History may already have acknowledged the message before POST returns.
          if (this.queues.get(peer) === queue && queue.entries.includes(entry)) {
            this.update(queue, queue.entries.map(item => item === entry
              ? {caption: '', message: {...saved, clientKey: saved.clientKey ?? message.clientKey}} : item));
          }
        } catch (error) {
          if (this.queues.get(peer) === queue && queue.entries.includes(entry)) {
            const sendError = controller.signal.aborted ? 'Sending timed out. Tap to retry.'
              : error instanceof Error ? error.message : 'Could not send message.';
            this.update(queue, queue.entries.map(item => item === entry
              ? {...item, message: {...item.message, status: 'failed', sendError}} : item));
          }
        } finally {
          clearTimeout(timer);
          queue.controller = undefined;
        }
      }
    } finally {
      queue.running = false;
    }
  }
}
