import { describe, expect, it } from 'vitest';
import { createSeenStore, SEEN_KEY } from './passportSeen.ts';
import type { KeyValueStorage } from './progressStore.ts';

class FakeStorage implements KeyValueStorage {
  data = new Map<string, string>();
  fail = false;
  getItem(key: string) {
    if (this.fail) throw new Error('blocked');
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.fail) throw new Error('blocked');
    this.data.set(key, value);
  }
}

describe('passport seen store', () => {
  it('is null until a first record is set, then reads it back from storage', () => {
    const storage = new FakeStorage();
    const store = createSeenStore(storage);
    expect(store.get()).toBeNull();
    store.set({ 'unit:anchors': 'gold' });
    expect(createSeenStore(storage).get()).toEqual({ 'unit:anchors': 'gold' });
    expect(JSON.parse(storage.data.get(SEEN_KEY)!)).toEqual({
      v: 1,
      seen: { 'unit:anchors': 'gold' },
    });
  });

  it('tells subscribers, and keeps the same snapshot between changes', () => {
    const store = createSeenStore(new FakeStorage());
    let calls = 0;
    const stop = store.subscribe(() => (calls += 1));
    store.set({ 'unit:anchors': 'earned' });
    expect(calls).toBe(1);
    expect(store.get()).toBe(store.get());
    stop();
    store.set({});
    expect(calls).toBe(1);
  });

  it('never throws: garbage, foreign levels, blocked or missing storage', () => {
    const storage = new FakeStorage();
    storage.data.set(SEEN_KEY, '{"v":1,"seen":{"unit:a":"gold","unit:b":"platinum","x":3}}');
    expect(createSeenStore(storage).get()).toEqual({ 'unit:a': 'gold' });
    storage.data.set(SEEN_KEY, 'not json');
    expect(createSeenStore(storage).get()).toBeNull();
    storage.fail = true;
    const blocked = createSeenStore(storage);
    expect(blocked.get()).toBeNull();
    blocked.set({ 'unit:a': 'gold' });
    expect(blocked.get()).toEqual({ 'unit:a': 'gold' });
    expect(createSeenStore(null).get()).toBeNull();
  });
});
