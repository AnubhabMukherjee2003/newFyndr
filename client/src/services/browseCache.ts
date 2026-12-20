import AsyncStorage from '@react-native-async-storage/async-storage';

export type Validator<T> = {previous?: T; tag?: string};
type Entry = {value: unknown; time: number; tag?: string};
const ttl = 60_000;
const maxAge = 24 * 60 * ttl;
const diskKeys = {feed: '@match/browse/v1/feed', matches: '@match/browse/v1/matches'};
type ListKey = keyof typeof diskKeys;
const listKey = (key: string): key is ListKey => key === 'feed' || key === 'matches';

export class BrowseCache {
  private owner?: string;
  private entries = new Map<string, Entry>();
  private pending = new Map<string, Promise<unknown>>();

  private restoring?: Set<string>;

  async restore(owner: string) {
    const keys = new Set(Object.keys(diskKeys));
    this.restoring = keys;
    this.owner = owner;
    const entries = this.entries;
    const stored = await AsyncStorage.multiGet(Object.values(diskKeys)).catch(() => []);
    for (const [key, value] of stored) {
      if (!value || this.restoring !== keys || this.entries !== entries || this.owner !== owner) continue;
      try {
        const record = JSON.parse(value);
        const name = key === diskKeys.feed ? 'feed' : 'matches';
        const valid = name === 'matches' ? Array.isArray(record.value) : Array.isArray(record.value?.items);
        if (keys.has(name) && record.owner === owner && valid && Date.now() - record.time < maxAge && !entries.has(name)) {
          entries.set(name, {value: record.value, time: record.time, tag: typeof record.tag === 'string' ? record.tag : undefined});
        }
      } catch { /* Ignore incomplete snapshots. */ }
    }
    if (this.restoring === keys) this.restoring = undefined;
  }

  start(owner: string) { this.owner = owner; }

  reset() {
    this.owner = undefined;
    this.entries = new Map();
    this.pending.clear();
    return AsyncStorage.multiRemove(Object.values(diskKeys));
  }

  peek<T>(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (entry && Date.now() - entry.time < maxAge) return entry.value as T;
  }

  async read<T>(key: string, fetchValue: (validator: Validator<T>) => Promise<T>, force = false, lifetime = ttl, onFresh?: (value: T) => Promise<void>): Promise<T> {
    const entry = this.entries.get(key);
    const pending = this.pending.get(key);
    if (pending) return pending as Promise<T>;
    if (!force && entry && Date.now() - entry.time < lifetime) return entry.value as T;
    const validator: Validator<T> = entry && Date.now() - entry.time < maxAge ? {previous: entry.value as T, tag: entry.tag} : {};
    const request = Promise.resolve().then(() => fetchValue(validator)).then(async value => {
      if (this.pending.get(key) !== request) throw Error('This view changed. Refresh to see the latest version.');
      const next = {time: Date.now(), value, tag: validator.tag};
      this.entries.set(key, next);
      // Bound the number of separately visited profile and schema entries.
      const detailKeys = [...this.entries.keys()].filter(k => k.startsWith('person/') || k.startsWith('schema/'));
      if (detailKeys.length > 20) this.entries.delete(detailKeys[0]);
      if (this.owner && listKey(key) && value !== entry?.value) {
        const payload = JSON.stringify({...next, owner: this.owner});
        // Avatar data URLs can make a list too large for one Android storage row.
        const write = payload.length <= 350_000 ? AsyncStorage.setItem(diskKeys[key], payload) : AsyncStorage.removeItem(diskKeys[key]);
        void write.catch(() => {});
      }
      if (onFresh) await onFresh(value);
      if (this.pending.get(key) !== request) throw Error('This view changed. Refresh to see the latest version.');
      return value;
    }).finally(() => {if (this.pending.get(key) === request) this.pending.delete(key);});
    this.pending.set(key, request);
    return request;
  }

  invalidate(...keys: string[]) {
    for (const key of keys) {
      this.restoring?.delete(key);
      this.entries.delete(key);
      this.pending.delete(key);
      if (listKey(key)) void AsyncStorage.removeItem(diskKeys[key]).catch(() => {});
    }
  }
}

export const browseCache = new BrowseCache();
