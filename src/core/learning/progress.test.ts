import { describe, expect, it } from 'vitest';
import {
  combineSessions,
  emptyProgress,
  isValidSession,
  newSessionId,
  parseProgress,
  serializeProgress,
  type AnswerTuple,
  type ProgressDoc,
  type SessionRecord,
} from './progress.ts';

const T0 = Date.UTC(2026, 10, 7, 10);

function session(
  i: string,
  a: readonly AnswerTuple[],
  over: Partial<SessionRecord> = {},
): SessionRecord {
  return {
    i,
    t: T0,
    z: -60,
    m: 'locate',
    g: 'europe-extended',
    s: 'a1b2c3d',
    v: 1,
    x: 'free',
    o: 'play',
    a,
    ...over,
  };
}

const X: AnswerTuple = ['ESP', 0, 0];
const Y: AnswerTuple = ['FRA', 1, ['BEL']];
const Z: AnswerTuple = ['ITA', 2, ['GRC', 'ALB']];

/** Deterministic uint32 generator (xorshift) for id tests. */
function gen(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>>= 0);
  };
}

describe('newSessionId', () => {
  it('is 14 base36 chars and differs for different random draws', () => {
    const r = gen(7);
    const a = newSessionId(r);
    const b = newSessionId(r);
    expect(a).toMatch(/^[0-9a-z]{14}$/);
    expect(b).toMatch(/^[0-9a-z]{14}$/);
    expect(a).not.toBe(b);
  });

  it('pads small values to a fixed length', () => {
    expect(newSessionId(() => 0)).toBe('00000000000000');
  });

  it('two tabs starting from the same document never share an id', () => {
    const ra = gen(11);
    const rb = gen(12345);
    const a = new Set(Array.from({ length: 10_000 }, () => newSessionId(ra)));
    const b = Array.from({ length: 10_000 }, () => newSessionId(rb));
    expect(a.size).toBe(10_000);
    expect(b.filter((id) => a.has(id))).toEqual([]);
  });
});

describe('combineSessions', () => {
  it('same content → same', () => {
    expect(combineSessions(session('s1', [X]), session('s1', [X]))).toEqual({
      kind: 'same',
      record: session('s1', [X]),
    });
  });

  it('prefix either way → extended with the longer', () => {
    const short = session('s1', [X]);
    const long = session('s1', [X, Y]);
    expect(combineSessions(short, long)).toEqual({ kind: 'extended', record: long });
    expect(combineSessions(long, short)).toEqual({ kind: 'extended', record: long });
  });

  it('divergent answers or different metadata → conflict, both ways', () => {
    const a = session('s1', [X, Y]);
    const b = session('s1', [X, Z]);
    const c = session('s1', [X], { m: 'place' });
    expect(combineSessions(a, b).kind).toBe('conflict');
    expect(combineSessions(b, a).kind).toBe('conflict');
    expect(combineSessions(session('s1', [X]), c).kind).toBe('conflict');
    expect(combineSessions(c, session('s1', [X])).kind).toBe('conflict');
  });
});

describe('parseProgress / serializeProgress', () => {
  const doc: ProgressDoc = {
    schema: 2,
    sessions: [
      session('3kq9z0d1x7a2mf', [X, Y, Z]),
      session('aaaaaaaaaaaaaa', [['DEU', 0, 0, 1]], { m: 'flags', x: 'review', o: 'today' }),
      session('bbbbbbbbbbbbbb-c1k2', [['city:Q90', 0, 0]], { g: 'group:anchors', x: 'guided' }),
    ],
  };

  it('round-trips', () => {
    expect(parseProgress(serializeProgress(doc))).toEqual({ kind: 'ok', from: 2, doc });
  });

  it('accepts an empty document', () => {
    expect(parseProgress('{"schema":1,"sessions":[]}')).toEqual({
      kind: 'ok',
      from: 1,
      doc: emptyProgress(),
    });
  });

  const raw = (sessions: unknown[], extra: Record<string, unknown> = {}) =>
    JSON.stringify({ schema: 2, sessions, ...extra });
  const s = (over: Record<string, unknown>) => ({ ...session('aaaaaaaaaaaaaa', [X]), ...over });

  it.each([
    ['not json', '{'],
    ['array root', '[]'],
    ['null root', 'null'],
    ['missing sessions', '{"schema":1}'],
    ['unknown top-level key', raw([], { deviceId: 'x' })],
    ['wrong mode', raw([s({ m: 'chess' })])],
    ['wrong context', raw([s({ x: 'arcade' })])],
    ['wrong origin', raw([s({ o: 'push' })])],
    ['bad outcome', raw([s({ a: [['ESP', 3, 0]] })])],
    ['bad direction', raw([s({ a: [['ESP', 0, 0, 2]] })])],
    ['answer tuple too long', raw([s({ a: [['ESP', 0, 0, 1, 1]] })])],
    ['duplicated session id', raw([s({}), s({})])],
    ['unknown session key', raw([s({ extra: 1 })])],
    ['missing session key', raw([{ ...s({}), v: undefined }])],
    ['bad entity (lowercase)', raw([s({ a: [['esp', 0, 0]] })])],
    ['bad entity (markup)', raw([s({ a: [['<script>', 0, 0]] })])],
    ['bad wrong answer', raw([s({ a: [['ESP', 1, ['<b>']]] })])],
    ['empty wrong list', raw([s({ a: [['ESP', 1, []]] })])],
    ['too many wrong answers', raw([s({ a: [['ESP', 1, Array(11).fill('FRA')]] })])],
    ['bad id', raw([s({ i: 'UPPER' })])],
    ['t out of range (0)', raw([s({ t: 0 })])],
    ['t out of range (2200)', raw([s({ t: Date.UTC(2200, 0, 1) })])],
    ['t not an integer', raw([s({ t: 1.5e12 + 0.5 })])],
    ['z out of range', raw([s({ z: 900 })])],
    ['bad seed', raw([s({ s: 'ZZZ' })])],
    ['bad rules version', raw([s({ v: 0 })])],
    ['bad set id', raw([s({ g: 'Europe Set' })])],
    ['too many answers in a session', raw([s({ a: Array(501).fill(X) })])],
  ])('rejects %s', (_, text) => {
    expect(parseProgress(text).kind).toBe('invalid');
  });

  it('rejects text above maxChars without parsing it', () => {
    expect(parseProgress(' '.repeat(5_000_001))).toEqual({
      kind: 'invalid',
      reason: 'too-large',
    });
  });

  it('reports a newer schema without touching it', () => {
    expect(parseProgress('{"schema":3,"sessions":[]}')).toEqual({ kind: 'newer', schema: 3 });
  });

  it('rejects a missing or older schema', () => {
    expect(parseProgress('{"sessions":[]}').kind).toBe('invalid');
    expect(parseProgress('{"schema":0,"sessions":[]}').kind).toBe('invalid');
  });

  it('measures the serialized size of a realistic 10-answer session', () => {
    const answers: AnswerTuple[] = [
      ['ESP', 2, ['DEU'], 0],
      ['BEL', 0, 0, 1],
      ['CHE', 0, 0, 0],
      ['DEU', 0, 0, 1],
      ['POL', 1, ['BEL'], 0],
      ['BIH', 0, 0, 1],
      ['IRL', 0, 0, 0],
      ['AUT', 0, 0, 1],
      ['ITA', 2, ['CZE'], 0],
      ['LUX', 0, 0, 1],
    ];
    const one = serializeProgress({
      schema: 2,
      sessions: [session('3kq9z0d1x7a2mf', answers, { m: 'flags' })],
    });
    expect(one.length).toBeLessThan(320);
  });
});

describe('review fixes (Task 2)', () => {
  it('M4: newSessionId refuses values that are not uint32 (e.g. Math.random)', () => {
    expect(() => newSessionId(() => 0.5)).toThrow();
    expect(() => newSessionId(() => 2 ** 32)).toThrow();
  });

  it('M5: an answer right at the first attempt cannot carry wrong answers', () => {
    const raw = JSON.stringify({
      schema: 2,
      sessions: [{ ...session('aaaaaaaaaaaaaa', []), a: [['ESP', 0, ['FRA']]] }],
    });
    expect(parseProgress(raw).kind).toBe('invalid');
  });

  it('isValidSession matches what parseProgress accepts', () => {
    expect(isValidSession(session('aaaaaaaaaaaaaa', [X]))).toBe(true);
    expect(isValidSession(session('aaaaaaaaaaaaaa', [X], { t: 0 }))).toBe(false);
  });

  it('parsed sessions come back with a fixed key order', () => {
    const rec = session('aaaaaaaaaaaaaa', [X]);
    const reversed = Object.fromEntries(Object.entries(rec).reverse());
    const r = parseProgress(JSON.stringify({ sessions: [reversed], schema: 2 }));
    expect(r.kind).toBe('ok');
    if (r.kind === 'ok') expect(Object.keys(r.doc.sessions[0]!)).toEqual(Object.keys(rec));
  });
});

describe('review fixes (Task 4, M8)', () => {
  it('Flags and Capitals answers need a direction; Locate and Place answers have none', () => {
    expect(isValidSession(session('aaaaaaaaaaaaaa', [['ESP', 0, 0]], { m: 'flags' }))).toBe(false);
    expect(isValidSession(session('aaaaaaaaaaaaaa', [['ESP', 0, 0, 1]], { m: 'capitals' }))).toBe(
      true,
    );
    expect(isValidSession(session('aaaaaaaaaaaaaa', [['ESP', 0, 0, 1]], { m: 'locate' }))).toBe(
      false,
    );
  });
});
