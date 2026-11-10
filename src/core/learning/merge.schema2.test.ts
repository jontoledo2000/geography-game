import { describe, expect, it } from 'vitest';
import { mergeProgress, upsertSession } from './merge.ts';
import {
  emptyProgress,
  serializeProgress,
  type AnySession,
  type LessonSession,
  type ProgressDoc,
  type SessionRecord,
} from './progress.ts';

const T0 = Date.UTC(2026, 10, 7, 10);

const lesson = (i: string, n: string, answers: number): LessonSession => ({
  i,
  t: T0,
  z: -60,
  m: 'mixed',
  g: 'europe-extended',
  s: 'a1b2c3d',
  v: 1,
  x: 'lesson',
  o: 'path',
  n,
  q: 3,
  a: (['ESP', 'FRA', 'ITA'] as const).slice(0, answers).map((e) => [e, 0, 0, 'tf', 0] as const),
});
const classic: SessionRecord = {
  i: 'cccccccc',
  t: T0,
  z: -60,
  m: 'locate',
  g: 'europe-extended',
  s: 'a1b2c3d',
  v: 1,
  x: 'free',
  o: 'play',
  a: [['ESP', 0, 0]],
};
const doc = (...sessions: AnySession[]): ProgressDoc => ({ schema: 2, sessions });

describe('schema 2: lesson sessions in merges', () => {
  it('two sessions of the same node with different ids both survive, without conflict', () => {
    const merged = mergeProgress(
      doc(lesson('aaaaaaaa', 'eu.anchors.1', 3)),
      doc(lesson('bbbbbbbb', 'eu.anchors.1', 3)),
    );
    expect(merged.doc.sessions.map((s) => s.i)).toEqual(['aaaaaaaa', 'bbbbbbbb']);
    expect(merged.conflicts).toEqual([]);
  });

  it('the longer version of a lesson session replaces the shorter one', () => {
    const merged = mergeProgress(
      doc(lesson('aaaaaaaa', 'eu.anchors.1', 1)),
      doc(lesson('aaaaaaaa', 'eu.anchors.1', 3)),
    );
    expect(merged.doc.sessions).toHaveLength(1);
    expect(merged.doc.sessions[0]!.a).toHaveLength(3);
    expect(merged.extended).toBe(1);
  });

  it('the same id on two different nodes keeps both, one as a conflict copy', () => {
    const merged = mergeProgress(
      doc(lesson('aaaaaaaa', 'eu.anchors.1', 3)),
      doc(lesson('aaaaaaaa', 'eu.anchors.2', 3)),
    );
    expect(merged.doc.sessions).toHaveLength(2);
    expect(merged.conflicts).toHaveLength(1);
  });

  it('is idempotent, commutative and associative with lesson sessions', () => {
    const a = doc(lesson('aaaaaaaa', 'eu.anchors.1', 2), classic);
    const b = doc(lesson('aaaaaaaa', 'eu.anchors.2', 3));
    const c = doc(lesson('bbbbbbbb', 'eu.anchors.1', 3), lesson('aaaaaaaa', 'eu.anchors.1', 3));
    const ab = mergeProgress(a, b).doc;
    expect(serializeProgress(mergeProgress(ab, ab).doc)).toBe(serializeProgress(ab));
    expect(serializeProgress(mergeProgress(b, a).doc)).toBe(serializeProgress(ab));
    expect(serializeProgress(mergeProgress(mergeProgress(a, b).doc, c).doc)).toBe(
      serializeProgress(mergeProgress(a, mergeProgress(b, c).doc).doc),
    );
  });

  it('the merged document is schema 2', () => {
    expect(mergeProgress(doc(classic), doc()).doc.schema).toBe(2);
  });

  it('upsertSession stores a lesson session and extends it answer by answer', () => {
    const one = upsertSession(emptyProgress(), lesson('aaaaaaaa', 'eu.anchors.1', 1));
    expect(one.change).toBe('inserted');
    const two = upsertSession(one.doc, lesson('aaaaaaaa', 'eu.anchors.1', 2));
    expect(two.change).toBe('extended');
    expect(upsertSession(two.doc, lesson('aaaaaaaa', 'eu.anchors.1', 1)).change).toBe('unchanged');
  });

  it('upsertSession refuses a lesson session with an unknown format', () => {
    const bad = { ...lesson('aaaaaaaa', 'eu.anchors.1', 1), a: [['ESP', 0, 0, 'zz', 0]] };
    expect(upsertSession(emptyProgress(), bad as unknown as LessonSession).change).toBe('rejected');
  });
});
