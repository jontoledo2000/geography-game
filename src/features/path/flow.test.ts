import { describe, expect, it } from 'vitest';
import { isValidSession, type LessonAnswer } from '../../core/learning/progress.ts';
import { pathNodes } from '../../core/lesson/path.ts';
import { EUROPE_PATH } from '../../data/paths.ts';
import { lessonMeta, lessonOutcome, practiceNodeId } from './flow.ts';

const nodes = pathNodes(EUROPE_PATH);
const node = (id: string) => nodes.find((n) => n.id === id)!;
const T0 = Date.UTC(2026, 10, 11, 10);
let n = 1;
const random = () => (n = (n * 48271) % 2147483647);
const ok = (e: string): LessonAnswer => [e, 0, 0, 'tf', 0];
const bad = (e: string): LessonAnswer => [e, 1, ['FRA'], 'tf', 0];

describe('lessonMeta', () => {
  it('lesson nodes record context lesson, challenges and exams context challenge', () => {
    const base = { origin: 'path', seed: 7, planned: 12, now: T0, offset: -60 } as const;
    const l = lessonMeta({ ...base, nodeId: 'eu.anchors.1', context: 'lesson' }, random);
    expect(l).toMatchObject({ m: 'mixed', n: 'eu.anchors.1', x: 'lesson', o: 'path', q: 12 });
    expect(l.g).toBe(EUROPE_PATH.setId);
    expect(isValidSession({ ...l, a: [ok('ESP')] })).toBe(true);
    const c = lessonMeta({ ...base, nodeId: 'eu.anchors.c', context: 'challenge' }, random);
    expect(isValidSession({ ...c, a: [ok('ESP')] })).toBe(true);
    const p = lessonMeta(
      { ...base, origin: 'skill', nodeId: practiceNodeId('flag'), context: 'practice' },
      random,
    );
    expect(isValidSession({ ...p, a: [[`ESP`, 0, 0, 'fc', 0]] })).toBe(true);
  });

  it('every start is a distinct session', () => {
    const input = {
      nodeId: 'eu.anchors.1',
      context: 'lesson',
      origin: 'path',
      seed: 7,
      planned: 3,
      now: T0,
      offset: 0,
    } as const;
    expect(lessonMeta(input, random).i).not.toBe(lessonMeta(input, random).i);
  });
});

describe('lessonOutcome', () => {
  const five = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'];
  it('a lesson node always ends as a lesson', () => {
    expect(lessonOutcome(node('eu.anchors.1'), 'lesson', five.map(bad), 5).kind).toBe('lesson');
  });
  it('a challenge with 4 of 5 at first try passes and names its unit', () => {
    const answers = [...five.slice(0, 4).map(ok), bad('GBR')];
    const r = lessonOutcome(node('eu.anchors.c'), 'challenge', answers, 5);
    expect(r).toMatchObject({ kind: 'passed', unitId: 'anchors' });
  });
  it('a challenge with 3 of 5 fails and lists what was missed', () => {
    const answers = [...five.slice(0, 3).map(ok), bad('DEU'), bad('GBR')];
    const r = lessonOutcome(node('eu.anchors.c'), 'challenge', answers, 5);
    expect(r.kind).toBe('failed');
    if (r.kind === 'failed') expect(r.result.failed.map((f) => f.entity)).toEqual(['DEU', 'GBR']);
  });
  it('a passed exam has no unit: it completes the section', () => {
    const r = lessonOutcome(node('eu.s1.x'), 'challenge', five.map(ok), 5);
    expect(r).toMatchObject({ kind: 'passed', unitId: null, sectionId: 's1' });
  });
  it('fix and practice sessions end as lessons', () => {
    expect(lessonOutcome(node('eu.anchors.c'), 'fix', five.map(ok), 5).kind).toBe('lesson');
    expect(lessonOutcome(null, 'practice', five.map(ok), 5).kind).toBe('lesson');
  });
});
