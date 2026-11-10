import { describe, expect, it } from 'vitest';
import { parseProgress, type ProgressDoc, type SessionRecord } from '../core/learning/progress.ts';
import {
  openProgressStore,
  PROGRESS_KEY,
  V1_BACKUP_KEY,
  type KeyValueStorage,
} from './progressStore.ts';

class FakeStorage implements KeyValueStorage {
  data = new Map<string, string>();
  /** Keys whose writes throw. */
  failOn = new Set<string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.failOn.has(key)) throw new Error('QuotaExceededError');
    this.data.set(key, value);
  }
}

const session = (i: string): SessionRecord => ({
  i,
  t: Date.UTC(2026, 10, 7, 10),
  z: -60,
  m: 'locate',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x: 'free',
  o: 'play',
  a: [['ESP', 0, 0]],
});
const V1_TEXT = JSON.stringify({ schema: 1, sessions: [session('aaaaaaaaaaaaaa')] });
const now = () => 1234;

function loaded(st: FakeStorage): {
  store: ReturnType<typeof openProgressStore>;
  doc: ProgressDoc;
} {
  const store = openProgressStore(st, now);
  const r = store.load();
  if (r.kind !== 'ok') throw new Error(`load: ${r.kind}`);
  return { store, doc: r.doc };
}

describe('progress store: schema 1 → 2', () => {
  it('loads a schema 1 document with all its sessions and writes nothing', () => {
    const st = new FakeStorage();
    st.data.set(PROGRESS_KEY, V1_TEXT);
    const { doc } = loaded(st);
    expect(doc.sessions.map((s) => s.i)).toEqual(['aaaaaaaaaaaaaa']);
    expect(st.data.get(PROGRESS_KEY)).toBe(V1_TEXT);
    expect(st.data.has(V1_BACKUP_KEY)).toBe(false);
  });

  it('the first save copies the schema 1 text aside, then writes schema 2 with every session', () => {
    const st = new FakeStorage();
    st.data.set(PROGRESS_KEY, V1_TEXT);
    const { store, doc } = loaded(st);
    const next = { ...doc, sessions: [...doc.sessions, session('bbbbbbbbbbbbbb')] };
    expect(store.save(next).kind).toBe('saved');
    expect(st.data.get(V1_BACKUP_KEY)).toBe(V1_TEXT);
    const written = parseProgress(st.data.get(PROGRESS_KEY)!);
    expect(written.kind === 'ok' && written.from).toBe(2);
    expect(written.kind === 'ok' && written.doc.sessions.map((s) => s.i)).toEqual([
      'aaaaaaaaaaaaaa',
      'bbbbbbbbbbbbbb',
    ]);
  });

  it('saving without changes still migrates, and keeps the backup', () => {
    const st = new FakeStorage();
    st.data.set(PROGRESS_KEY, V1_TEXT);
    const { store, doc } = loaded(st);
    expect(store.save(doc).kind).toBe('saved');
    expect(st.data.get(V1_BACKUP_KEY)).toBe(V1_TEXT);
    expect(JSON.parse(st.data.get(PROGRESS_KEY)!).schema).toBe(2);
  });

  it('if the backup cannot be written, nothing is overwritten and the save fails', () => {
    const st = new FakeStorage();
    st.data.set(PROGRESS_KEY, V1_TEXT);
    st.failOn.add(V1_BACKUP_KEY);
    const { store, doc } = loaded(st);
    expect(store.save(doc)).toEqual({ kind: 'failed', reason: 'write' });
    expect(st.data.get(PROGRESS_KEY)).toBe(V1_TEXT);
  });

  it('an existing backup is never replaced', () => {
    const st = new FakeStorage();
    st.data.set(PROGRESS_KEY, V1_TEXT);
    st.data.set(V1_BACKUP_KEY, 'older backup');
    const { store, doc } = loaded(st);
    expect(store.save(doc).kind).toBe('saved');
    expect(st.data.get(V1_BACKUP_KEY)).toBe('older backup');
  });

  it('no backup is written when the stored text is already schema 2', () => {
    const st = new FakeStorage();
    const store = openProgressStore(st, now);
    store.load();
    store.save({ schema: 2, sessions: [session('aaaaaaaaaaaaaa')] });
    store.save({ schema: 2, sessions: [session('aaaaaaaaaaaaaa'), session('bbbbbbbbbbbbbb')] });
    expect(st.data.has(V1_BACKUP_KEY)).toBe(false);
  });

  it('another tab still on schema 1 wrote meanwhile: its sessions are merged and backed up', () => {
    const st = new FakeStorage();
    const store = openProgressStore(st, now);
    store.load();
    st.data.set(PROGRESS_KEY, V1_TEXT);
    expect(store.save({ schema: 2, sessions: [session('bbbbbbbbbbbbbb')] }).kind).toBe('saved');
    expect(st.data.get(V1_BACKUP_KEY)).toBe(V1_TEXT);
    expect(JSON.parse(st.data.get(PROGRESS_KEY)!).sessions).toHaveLength(2);
  });
});
