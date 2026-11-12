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

describe('passport seen store across tabs and imports', () => {
  it('a write keeps what another tab recorded meanwhile (the higher level of each stamp)', () => {
    const storage = new FakeStorage();
    const a = createSeenStore(storage);
    const b = createSeenStore(storage);
    a.set({ 'unit:anchors': 'earned' });
    b.set({ 'unit:atlantic': 'gold', 'unit:anchors': 'earned' });
    a.set({ 'unit:anchors': 'gold' });
    expect(createSeenStore(storage).get()).toEqual({
      'unit:anchors': 'gold',
      'unit:atlantic': 'gold',
    });
    expect(a.get()).toEqual({ 'unit:anchors': 'gold', 'unit:atlantic': 'gold' });
  });

  it('refresh reads what another tab wrote, and tells subscribers', () => {
    const storage = new FakeStorage();
    const a = createSeenStore(storage);
    a.set({});
    createSeenStore(storage).set({ 'unit:central': 'gold' });
    let calls = 0;
    a.subscribe(() => (calls += 1));
    a.refresh();
    expect(a.get()).toEqual({ 'unit:central': 'gold' });
    expect(calls).toBe(1);
  });

  it('rebase (after an import) empties the snapshot; the next write still keeps the stored record', () => {
    const storage = new FakeStorage();
    const a = createSeenStore(storage);
    a.set({ 'unit:anchors': 'gold' });
    a.rebase();
    expect(a.get()).toBeNull();
    a.set({ 'unit:atlantic': 'earned' });
    expect(a.get()).toEqual({ 'unit:anchors': 'gold', 'unit:atlantic': 'earned' });
  });
});
