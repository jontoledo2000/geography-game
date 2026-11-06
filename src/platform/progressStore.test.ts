import { describe, expect, it } from 'vitest';
import {
  emptyProgress,
  parseProgress,
  serializeProgress,
  type AnswerTuple,
  type ProgressDoc,
  type SessionRecord,
} from '../core/learning/progress.ts';
import { openProgressStore, PROGRESS_KEY, type KeyValueStorage } from './progressStore.ts';

/** In-memory storage; `between` runs inside the next setItem, before writing (interleaving). */
class FakeStorage implements KeyValueStorage {
  data = new Map<string, string>();
  failSet = false;
  failGet = false;
  writes = 0;
  between: (() => void) | null = null;
  getItem(key: string) {
    if (this.failGet) throw new Error('blocked');
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.failSet) throw new Error('QuotaExceededError');
    const hook = this.between;
    this.between = null;
    hook?.();
    this.writes += 1;
    this.data.set(key, value);
  }
}

const T0 = Date.UTC(2026, 10, 7, 10);
const session = (i: string, a: readonly AnswerTuple[]): SessionRecord => ({
  i,
  t: T0,
  z: -60,
  m: 'locate',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x: 'free',
  o: 'play',
  a,
});
const withSession = (d: ProgressDoc, s: SessionRecord): ProgressDoc => ({
  ...d,
  sessions: [...d.sessions, s],
});
const stored = (st: FakeStorage) => {
  const r = parseProgress(st.data.get(PROGRESS_KEY)!);
  if (r.kind !== 'ok') throw new Error('stored doc invalid');
  return r.doc;
};
const now = () => 1234;
const A = 'aaaaaaaaaaaaaa';
const B = 'bbbbbbbbbbbbbb';

describe('openProgressStore', () => {
  it('fresh storage → fresh empty doc', () => {
    expect(openProgressStore(new FakeStorage(), now).load()).toEqual({
      kind: 'fresh',
      doc: emptyProgress(),
    });
  });

  it('saves and loads the same doc', () => {
    const st = new FakeStorage();
    const doc = withSession(emptyProgress(), session(A, [['ESP', 0, 0]]));
    const store = openProgressStore(st, now);
    store.load();
    expect(store.save(doc).kind).toBe('saved');
    expect(openProgressStore(st, now).load()).toEqual({ kind: 'ok', doc });
  });

  it('load never writes; the first save preserves an unreadable document exactly once', () => {
    const st = new FakeStorage();
    st.data.set(PROGRESS_KEY, '{broken');
    let clock = 1000;
    const store = openProgressStore(st, () => clock++);
    expect(store.load()).toEqual({ kind: 'invalid', doc: emptyProgress() });
    expect(store.load().kind).toBe('invalid');
    expect(st.writes).toBe(0);
    store.save(withSession(emptyProgress(), session(A, [['ESP', 0, 0]])));
    store.save(
      withSession(
        emptyProgress(),
        session(A, [
          ['ESP', 0, 0],
          ['FRA', 0, 0],
        ]),
      ),
    );
    const copies = [...st.data.keys()].filter((k) => k.startsWith(`${PROGRESS_KEY}:invalid:`));
    expect(copies).toHaveLength(1);
    expect(st.data.get(copies[0]!)).toBe('{broken');
    expect(stored(st).sessions[0]!.a).toHaveLength(2);
  });

  it('never overwrites an unreadable document it could not preserve', () => {
    const st = new FakeStorage();
    st.data.set(PROGRESS_KEY, '{broken');
    const store = openProgressStore(st, now);
    store.load();
    st.failSet = true;
    expect(store.save(withSession(emptyProgress(), session(A, [['ESP', 0, 0]]))).kind).toBe(
      'failed',
    );
    st.failSet = false;
    expect(st.data.get(PROGRESS_KEY)).toBe('{broken');
  });

  it('save merges with what another tab saved meanwhile', () => {
    const st = new FakeStorage();
    const a = openProgressStore(st, now);
    const b = openProgressStore(st, now);
    const base = a.load().doc;
    b.load();
    b.save(withSession(base, session(B, [['FRA', 0, 0]])));
    a.save(withSession(base, session(A, [['ESP', 0, 0]])));
    expect(
      stored(st)
        .sessions.map((s) => s.i)
        .sort(),
    ).toEqual([A, B]);
  });

  it('interleaved write: the lost session is detected and repaired via the storage event', () => {
    const st = new FakeStorage();
    const a = openProgressStore(st, now);
    const b = openProgressStore(st, now);
    const base = a.load().doc;
    b.load();
    const memA = withSession(base, session(A, [['ESP', 0, 0]]));
    const memB = withSession(base, session(B, [['FRA', 0, 0]]));
    // B writes between the read and the write of A: the write of A loses the session of B
    st.between = () => b.save(memB);
    a.save(memA);
    expect(stored(st).sessions.map((s) => s.i)).toEqual([A]);
    // B receives the storage event with the document of A
    const ext = b.external(st.data.get(PROGRESS_KEY)!, memB)!;
    expect(ext.needsRepair).toBe(true);
    expect(ext.changed).toBe(true);
    b.save(ext.doc);
    expect(
      stored(st)
        .sessions.map((s) => s.i)
        .sort(),
    ).toEqual([A, B]);
    // A receives the repair: it adopts the session of B and has nothing to repair
    const back = a.external(st.data.get(PROGRESS_KEY)!, memA)!;
    expect(back.changed).toBe(true);
    expect(back.needsRepair).toBe(false);
  });

  it('an external document equal to memory changes nothing (no ping-pong)', () => {
    const st = new FakeStorage();
    const store = openProgressStore(st, now);
    store.load();
    const doc = withSession(emptyProgress(), session(A, [['ESP', 0, 0]]));
    store.save(doc);
    expect(store.external(st.data.get(PROGRESS_KEY)!, doc)).toMatchObject({
      changed: false,
      needsRepair: false,
    });
    expect(store.external('{broken', doc)).toBeNull();
    const other = withSession(emptyProgress(), session(B, [['FRA', 0, 0]]));
    expect(store.external(serializeProgress(other), doc)!.incoming).toEqual(other);
    expect(store.external(null, doc)).toBeNull();
  });

  it('does not rewrite identical content', () => {
    const st = new FakeStorage();
    const store = openProgressStore(st, now);
    store.load();
    const doc = withSession(emptyProgress(), session(A, [['ESP', 0, 0]]));
    store.save(doc);
    const before = st.writes;
    expect(store.save(doc).kind).toBe('saved');
    expect(st.writes).toBe(before);
  });

  it('refuses to write a document above the size limit', () => {
    const st = new FakeStorage();
    const store = openProgressStore(st, now, 1_000, 500);
    store.load();
    const big = withSession(
      emptyProgress(),
      session(
        A,
        Array.from({ length: 60 }, (): AnswerTuple => ['ESP', 0, 0]),
      ),
    );
    expect(store.save(big)).toEqual({ kind: 'failed', reason: 'too-large' });
    expect(st.data.has(PROGRESS_KEY)).toBe(false);
  });

  it('setItem throwing → failed; getItem throwing or null storage → unavailable', () => {
    const st = new FakeStorage();
    const store = openProgressStore(st, now);
    store.load();
    st.failSet = true;
    expect(store.save(withSession(emptyProgress(), session(A, [['ESP', 0, 0]])))).toEqual({
      kind: 'failed',
      reason: 'write',
    });
    const blocked = new FakeStorage();
    blocked.failGet = true;
    expect(openProgressStore(blocked, now).load().kind).toBe('unavailable');
    const none = openProgressStore(null, now);
    expect(none.load()).toEqual({ kind: 'unavailable', doc: emptyProgress() });
    expect(none.save(emptyProgress())).toEqual({ kind: 'failed', reason: 'unavailable' });
  });

  it('newer schema → read-only, never written', () => {
    const st = new FakeStorage();
    st.data.set(PROGRESS_KEY, '{"schema":2,"sessions":[]}');
    const store = openProgressStore(st, now);
    expect(store.load()).toEqual({ kind: 'newer', schema: 2, doc: emptyProgress() });
    expect(store.save(emptyProgress())).toEqual({ kind: 'read-only' });
    expect(st.data.get(PROGRESS_KEY)).toBe('{"schema":2,"sessions":[]}');
  });

  it('reports nearLimit above 70% of the budget', () => {
    const st = new FakeStorage();
    const store = openProgressStore(st, now, 1_000);
    store.load();
    const big = withSession(
      emptyProgress(),
      session(
        A,
        Array.from({ length: 60 }, (): AnswerTuple => ['ESP', 0, 0]),
      ),
    );
    expect(serializeProgress(big).length).toBeGreaterThan(700);
    const r = store.save(big);
    expect(r.kind === 'saved' && r.nearLimit).toBe(true);
  });
});

describe('import persistence (publication fixes)', () => {
  it('a failed save (e.g. while importing) keeps the stored progress intact', () => {
    const st = new FakeStorage();
    const store = openProgressStore(st, now);
    store.load();
    const before = withSession(emptyProgress(), session(A, [['ESP', 0, 0]]));
    store.save(before);
    const raw = st.data.get(PROGRESS_KEY);
    st.failSet = true;
    const merged = withSession(before, session(B, [['FRA', 0, 0]]));
    expect(store.save(merged).kind).toBe('failed');
    expect(st.data.get(PROGRESS_KEY)).toBe(raw);
    st.failSet = false;
    // a later save (next answer) stores the merged data
    expect(store.save(merged).kind).toBe('saved');
    expect(stored(st).sessions.map((s) => s.i)).toEqual([A, B]);
  });
});
