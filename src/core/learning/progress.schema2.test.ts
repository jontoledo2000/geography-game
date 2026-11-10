import { describe, expect, it } from 'vitest';
import {
  combineSessions,
  isValidSession,
  parseProgress,
  serializeProgress,
  type AnySession,
  type SessionRecord,
} from './progress.ts';

const T0 = Date.UTC(2026, 10, 7, 10);

const classic: SessionRecord = {
  i: 'aaaaaaaa',
  t: T0,
  z: -60,
  m: 'locate',
  g: 'europe-extended',
  s: 'a1b2c3d',
  v: 1,
  x: 'free',
  o: 'play',
  a: [
    ['ESP', 0, 0],
    ['FRA', 1, ['BEL']],
  ],
};

const lesson = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  i: 'lesson0001',
  t: T0,
  z: -60,
  m: 'mixed',
  g: 'europe-extended',
  s: 'a1b2c3d',
  v: 1,
  x: 'lesson',
  o: 'path',
  n: 'eu.anchors.1',
  q: 9,
  a: [
    ['ESP', 0, 0, 'th', 0],
    ['FRA', 2, ['ESP'], 'tf', 0],
    ['FRA', 0, 0, 'tf', 1],
  ],
  ...over,
});
const without = (key: string) => {
  const copy = lesson();
  delete copy[key];
  return copy;
};
const text = (schema: number, sessions: unknown[]) => JSON.stringify({ schema, sessions });

describe('schema 2: reading schema 1', () => {
  it('a schema 1 document parses as schema 2 with the same sessions (from: 1)', () => {
    expect(parseProgress(text(1, [classic]))).toEqual({
      kind: 'ok',
      from: 1,
      doc: { schema: 2, sessions: [classic] },
    });
  });

  it('schema 1 → serialize → parse gives from: 2 and identical sessions', () => {
    const first = parseProgress(text(1, [classic]));
    if (first.kind !== 'ok') throw new Error('fixture');
    expect(parseProgress(serializeProgress(first.doc))).toEqual({
      kind: 'ok',
      from: 2,
      doc: first.doc,
    });
  });

  it('a schema 1 document cannot carry schema 2 content', () => {
    expect(parseProgress(text(1, [lesson()])).kind).toBe('invalid');
    expect(parseProgress(text(1, [{ ...classic, x: 'practice' }])).kind).toBe('invalid');
    expect(parseProgress(text(1, [{ ...classic, o: 'skill' }])).kind).toBe('invalid');
  });

  it('schema 3 is "newer"', () => {
    expect(parseProgress(text(3, []))).toEqual({ kind: 'newer', schema: 3 });
  });
});

describe('schema 2: lesson sessions', () => {
  it('accepts a lesson session', () => {
    expect(parseProgress(text(2, [lesson()])).kind).toBe('ok');
    expect(isValidSession(lesson())).toBe(true);
  });

  it('accepts every format of the closed list', () => {
    const formats = 'th tf mn mn2 fc fc2 cf cf2 kc kc2 ck ck2 fm km mf mk pl'.split(' ');
    const a = formats.map((f) => ['ESP', 0, 0, f, 0]);
    expect(parseProgress(text(2, [lesson({ a, q: a.length })])).kind).toBe('ok');
  });

  it('accepts the practice context and the skill origin on classic sessions', () => {
    expect(parseProgress(text(2, [{ ...classic, x: 'practice', o: 'skill' }])).kind).toBe('ok');
  });

  it('accepts a lesson started from the welcome screen and the challenge and fix contexts', () => {
    expect(isValidSession(lesson({ o: 'welcome' }))).toBe(true);
    expect(isValidSession(lesson({ x: 'challenge' }))).toBe(true);
    expect(isValidSession(lesson({ x: 'fix' }))).toBe(true);
    // A skill practice played with the lesson engine.
    expect(isValidSession(lesson({ x: 'practice', o: 'skill', n: 'eu.practice.flag' }))).toBe(true);
  });

  it.each([
    ['an unknown format', lesson({ a: [['ESP', 0, 0, 'zz', 0]] })],
    ['retry 2', lesson({ a: [['ESP', 0, 0, 'th', 2]] })],
    ['a 4-tuple in a mixed session', lesson({ a: [['ESP', 0, 0, 0]] })],
    ['a right answer with wrong answers', lesson({ a: [['ESP', 0, ['FRA'], 'th', 0]] })],
    ['mixed without q', without('q')],
    ['mixed without n', without('n')],
    ['q = 0', lesson({ q: 0 })],
    ['q = 501', lesson({ q: 501 })],
    ['q below the number of first-pass answers', lesson({ q: 1 })],
    ['a node id with spaces', lesson({ n: 'eu anchors' })],
    ['context lesson with mode locate', lesson({ m: 'locate' })],
    ['context free with mode mixed', lesson({ x: 'free' })],
    ['origin play on a lesson', lesson({ o: 'play' })],
    ['an extra key on a lesson', lesson({ extra: 1 })],
    ['n on a classic session', { ...classic, n: 'eu.anchors.1' }],
    ['origin path on a classic session', { ...classic, o: 'path' }],
    ['context lesson on a classic session', { ...classic, x: 'lesson' }],
    ['a 5-tuple in a classic session', { ...classic, a: [['ESP', 0, 0, 'tf', 0]] }],
  ])('rejects %s', (_name, bad) => {
    expect(parseProgress(text(2, [bad])).kind).toBe('invalid');
    expect(isValidSession(bad)).toBe(false);
  });

  it('comes back with keys in the order i t z m g s v x o n q a', () => {
    const shuffled = Object.fromEntries(Object.entries(lesson()).reverse());
    const r = parseProgress(text(2, [shuffled]));
    if (r.kind !== 'ok') throw new Error('fixture');
    expect(Object.keys(r.doc.sessions[0]!).join(' ')).toBe('i t z m g s v x o n q a');
  });

  it('classic sessions keep exactly their ten keys', () => {
    const r = parseProgress(text(2, [classic]));
    if (r.kind !== 'ok') throw new Error('fixture');
    expect(Object.keys(r.doc.sessions[0]!).join(' ')).toBe('i t z m g s v x o a');
  });

  it('a different node or planned count is a conflict, never an extension', () => {
    const a = lesson() as unknown as AnySession;
    expect(combineSessions(a, lesson({ n: 'eu.anchors.2' }) as unknown as AnySession).kind).toBe(
      'conflict',
    );
    expect(combineSessions(a, lesson({ q: 12 }) as unknown as AnySession).kind).toBe('conflict');
    expect(combineSessions(a, a).kind).toBe('same');
  });
});
