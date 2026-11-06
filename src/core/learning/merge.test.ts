import { describe, expect, it } from 'vitest';
import { conflictCopyId, fnv1a32, mergeProgress, upsertSession } from './merge.ts';
import {
  emptyProgress,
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
const doc = (...sessions: SessionRecord[]): ProgressDoc => ({ schema: 1, sessions });

const X: AnswerTuple = ['ESP', 0, 0];
const Y: AnswerTuple = ['FRA', 1, ['BEL']];
const Z: AnswerTuple = ['ITA', 2, ['GRC']];
const W: AnswerTuple = ['DEU', 0, 0];

const allAnswers = (d: ProgressDoc) =>
  d.sessions.flatMap((s) => s.a.map((x) => `${s.t}|${JSON.stringify(x)}`));

describe('fnv1a32', () => {
  it('matches the reference FNV-1a values', () => {
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
    expect(fnv1a32('foobar')).toBe(0xbf9cf968);
  });
});

describe('mergeProgress', () => {
  it('adds sessions from another device, sorted by (t, i)', () => {
    const a = doc(session('bbbbbbbbbbbbbb', [X], { t: T0 + 2000 }));
    const b = doc(session('aaaaaaaaaaaaaa', [Y], { t: T0 + 2000 }), session('cccccccccccccc', [Z]));
    const r = mergeProgress(a, b);
    expect(r.doc.sessions.map((s) => s.i)).toEqual([
      'cccccccccccccc',
      'aaaaaaaaaaaaaa',
      'bbbbbbbbbbbbbb',
    ]);
    expect(r.added).toBe(2);
    expect(r.extended).toBe(0);
    expect(r.conflicts).toEqual([]);
  });

  it('extends a partially written session', () => {
    const r = mergeProgress(doc(session('s1aaaa', [X])), doc(session('s1aaaa', [X, Y])));
    expect(r.doc.sessions).toEqual([session('s1aaaa', [X, Y])]);
    expect(r.extended).toBe(1);
    expect(r.added).toBe(0);
  });

  it('keeps both versions on a real conflict and loses no answer', () => {
    const a = doc(session('s1aaaa', [X, Y]));
    const b = doc(session('s1aaaa', [X, Z]));
    const r = mergeProgress(a, b);
    expect(r.doc.sessions).toHaveLength(2);
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0]!.id).toBe('s1aaaa');
    expect(r.conflicts[0]!.copyId).toMatch(/^s1aaaa-c[0-9a-z]{1,8}$/);
    for (const x of [...allAnswers(a), ...allAnswers(b)]) expect(allAnswers(r.doc)).toContain(x);
  });

  it('treats different metadata under one id as a conflict', () => {
    const r = mergeProgress(
      doc(session('s1aaaa', [X])),
      doc(session('s1aaaa', [X], { m: 'place' })),
    );
    expect(r.doc.sessions).toHaveLength(2);
  });

  const a = doc(session('s1aaaa', [X, Y]), session('s2aaaa', [W]));
  const b = doc(session('s1aaaa', [X, Z]), session('s3aaaa', [Y], { t: T0 - 1000 }));
  const c = doc(
    session('s1aaaa', [X, Y, W]),
    session('s1aaaa-c00', [Z]),
    session('s2aaaa', [W, X]),
  );

  it('is idempotent', () => {
    const once = mergeProgress(a, b).doc;
    expect(mergeProgress(once, b).doc).toEqual(once);
    expect(mergeProgress(once, once).doc).toEqual(once);
  });

  it('is commutative, also with conflicts', () => {
    expect(mergeProgress(a, b).doc).toEqual(mergeProgress(b, a).doc);
    expect(mergeProgress(a, c).doc).toEqual(mergeProgress(c, a).doc);
  });

  it('is associative, also with conflicts', () => {
    expect(mergeProgress(mergeProgress(a, b).doc, c).doc).toEqual(
      mergeProgress(a, mergeProgress(b, c).doc).doc,
    );
  });

  it('never loses an answer across three-way merges', () => {
    const r = mergeProgress(mergeProgress(a, b).doc, c).doc;
    for (const x of [...allAnswers(a), ...allAnswers(b), ...allAnswers(c)]) {
      expect(allAnswers(r)).toContain(x);
    }
  });

  it('conflict copy ids are stable and never grow', () => {
    const once = mergeProgress(a, b).doc;
    const copy = once.sessions.find((s) => s.i.includes('-c'))!;
    expect(conflictCopyId(copy)).toBe(copy.i);
    const twice = mergeProgress(once, doc(session('s1aaaa', [X, Z, W]))).doc;
    for (const s of twice.sessions) expect(s.i.split('-c').length).toBeLessThanOrEqual(2);
  });

  it('merging with an empty document is the identity on sessions', () => {
    expect(mergeProgress(emptyProgress(), a).doc).toEqual(mergeProgress(a, emptyProgress()).doc);
    expect(mergeProgress(a, emptyProgress()).added).toBe(0);
  });
});

describe('upsertSession', () => {
  it('is idempotent and ignores stale callbacks', () => {
    let d: ProgressDoc = emptyProgress();
    let r = upsertSession(d, session('s1aaaa', [X]));
    expect(r.change).toBe('inserted');
    d = r.doc;
    r = upsertSession(d, session('s1aaaa', [X]));
    expect(r.change).toBe('unchanged');
    expect(r.doc).toBe(d);
    r = upsertSession(d, session('s1aaaa', [X, Y]));
    expect(r.change).toBe('extended');
    d = r.doc;
    r = upsertSession(d, session('s1aaaa', [X]));
    expect(r.change).toBe('unchanged');
    expect(r.doc).toBe(d);
    expect(d.sessions).toEqual([session('s1aaaa', [X, Y])]);
  });

  it('keeps other sessions untouched', () => {
    let d = upsertSession(emptyProgress(), session('s1aaaa', [X])).doc;
    d = upsertSession(d, session('s2aaaa', [Y])).doc;
    d = upsertSession(d, session('s1aaaa', [X, Z])).doc;
    expect(d.sessions.map((s) => [s.i, s.a.length])).toEqual([
      ['s1aaaa', 2],
      ['s2aaaa', 1],
    ]);
  });

  it('keeps both versions on conflict', () => {
    const d = upsertSession(emptyProgress(), session('s1aaaa', [X, Y])).doc;
    const r = upsertSession(d, session('s1aaaa', [X, Z]));
    expect(r.change).toBe('conflict');
    expect(r.doc.sessions).toHaveLength(2);
    expect(allAnswers(r.doc)).toContain(`${T0}|${JSON.stringify(Z)}`);
    expect(allAnswers(r.doc)).toContain(`${T0}|${JSON.stringify(Y)}`);
  });
});
