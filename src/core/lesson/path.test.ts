import { describe, expect, it } from 'vitest';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import { EUROPE_PATH } from '../../data/paths.ts';
import type { Format } from '../learning/formats.ts';
import { deriveItems, type ItemState } from '../learning/mastery.ts';
import type {
  AnySession,
  LessonSession,
  Outcome,
  ProgressDoc,
  SessionContext,
} from '../learning/progress.ts';
import type { Skill } from '../learning/skills.ts';
import { LESSON_RULES, nodeDone, pathNodes, pathProgress, type PathNode } from './path.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1, 9);
let counter = 0;

type A = readonly [entity: string, outcome: Outcome, format: Format, retry?: 0 | 1];

function session(
  n: string,
  x: SessionContext,
  q: number,
  answers: readonly A[],
  day = 1,
): LessonSession {
  return {
    i: `p${(counter++).toString(36).padStart(7, '0')}`,
    t: T0 + (day - 1) * DAY + counter * 1000,
    z: -60,
    m: 'mixed',
    g: 'europe-extended',
    s: '1',
    v: 1,
    x,
    o: 'path',
    n,
    q,
    a: answers.map(([e, o, f, r]) => [e, o, o === 0 ? 0 : ['FRA'], f, r ?? 0] as const),
  };
}
const right = (n: number): A[] => Array.from({ length: n }, () => ['ESP', 0, 'tf'] as const);
const wrong = (n: number): A[] => Array.from({ length: n }, () => ['ESP', 2, 'tf'] as const);
const lessonDone = (n: string, day = 1) => session(n, 'lesson', 3, right(3), day);
const challenge = (n: string, q: number, ok: number, day = 1) =>
  session(n, 'challenge', q, [...right(ok), ...wrong(q - ok)], day);

const doc = (...sessions: AnySession[]): ProgressDoc => ({ schema: 2, sessions });
const NO_ITEMS: ReadonlyMap<string, ItemState> = new Map();
const ANCHORS = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'];
const POOLS: Readonly<Record<Skill, readonly string[]>> = {
  location: EUROPE_GROUPS.groups.flatMap((g) => g.countryIds),
  flag: EUROPE_GROUPS.groups.flatMap((g) => g.countryIds),
  capital: EUROPE_GROUPS.groups.flatMap((g) => g.countryIds),
  shape: EUROPE_GROUPS.groups.flatMap((g) => g.countryIds).filter((id) => id !== 'GBR'),
};
const progress = (d: ProgressDoc, items = NO_ITEMS) =>
  pathProgress(EUROPE_PATH, EUROPE_GROUPS, d, items, POOLS);
const node = (id: string): PathNode => pathNodes(EUROPE_PATH).find((n) => n.id === id)!;

describe('pathNodes', () => {
  it('lists the nodes of section 1 in order', () => {
    expect(pathNodes(EUROPE_PATH).map((n) => n.id)).toEqual([
      'eu.anchors.1',
      'eu.anchors.2',
      'eu.anchors.3',
      'eu.anchors.4',
      'eu.anchors.c',
      'eu.atlantic.1',
      'eu.atlantic.2',
      'eu.atlantic.3',
      'eu.atlantic.4',
      'eu.atlantic.r',
      'eu.atlantic.c',
      'eu.central.1',
      'eu.central.2',
      'eu.central.3',
      'eu.central.4',
      'eu.central.r',
      'eu.central.c',
      'eu.s1.x',
    ]);
  });

  it('gives every node its kind, unit and section', () => {
    expect(node('eu.anchors.1')).toEqual({
      id: 'eu.anchors.1',
      kind: 'location',
      sectionId: 's1',
      unitId: 'anchors',
    });
    expect(
      pathNodes(EUROPE_PATH)
        .slice(5, 11)
        .map((n) => n.kind),
    ).toEqual(['location', 'flags', 'capitals', 'mix', 'review', 'challenge']);
    expect(node('eu.s1.x')).toEqual({ id: 'eu.s1.x', kind: 'exam', sectionId: 's1', unitId: null });
  });

  it('every node id is a valid session node id', () => {
    for (const n of pathNodes(EUROPE_PATH)) expect(n.id).toMatch(/^[a-z0-9.-]{1,40}$/);
  });
});

describe('nodeDone', () => {
  it('a lesson is done when its closing answers reach the planned count', () => {
    expect(nodeDone(doc(lessonDone('eu.anchors.1')), node('eu.anchors.1'))).toBe(true);
    expect(nodeDone(doc(lessonDone('eu.anchors.2')), node('eu.anchors.1'))).toBe(false);
  });

  it('an abandoned lesson (fewer closing answers than planned) is not done', () => {
    const half = session('eu.anchors.1', 'lesson', 3, right(2));
    expect(nodeDone(doc(half), node('eu.anchors.1'))).toBe(false);
  });

  it('a failed first pass plus its right retry closes one answer, not two', () => {
    const s = session('eu.anchors.1', 'lesson', 3, [
      ['ESP', 0, 'tf'],
      ['FRA', 2, 'tf'],
      ['FRA', 0, 'tf', 1],
    ]);
    expect(nodeDone(doc(s), node('eu.anchors.1'))).toBe(false);
    const full = session('eu.anchors.1', 'lesson', 3, [
      ['ESP', 0, 'tf'],
      ['FRA', 2, 'tf'],
      ['ITA', 0, 'tf'],
      ['FRA', 0, 'tf', 1],
    ]);
    expect(nodeDone(doc(full), node('eu.anchors.1'))).toBe(true);
  });

  it('matching and placing close their answers whatever the outcome', () => {
    const s = session('eu.anchors.4', 'lesson', 3, [
      ['ESP', 2, 'pl'],
      ['FRA', 1, 'pl'],
      ['ITA', 2, 'mf'],
    ]);
    expect(nodeDone(doc(s), node('eu.anchors.4'))).toBe(true);
  });

  it('a challenge passes with 12 of 15 right at the first try, not with 11', () => {
    expect(LESSON_RULES.passRatio).toBe(0.8);
    expect(nodeDone(doc(challenge('eu.anchors.c', 15, 12)), node('eu.anchors.c'))).toBe(true);
    expect(nodeDone(doc(challenge('eu.anchors.c', 15, 11)), node('eu.anchors.c'))).toBe(false);
  });

  it('a challenge left halfway never passes, however well it was going', () => {
    const half = session('eu.anchors.c', 'challenge', 15, right(13));
    expect(nodeDone(doc(half), node('eu.anchors.c'))).toBe(false);
  });

  it('a lesson session never passes a challenge node, nor a fix session a lesson node', () => {
    expect(
      nodeDone(doc(session('eu.anchors.c', 'lesson', 15, right(15))), node('eu.anchors.c')),
    ).toBe(false);
    expect(nodeDone(doc(session('eu.anchors.1', 'fix', 3, right(3))), node('eu.anchors.1'))).toBe(
      false,
    );
  });

  it('several attempts: one passed attempt is enough', () => {
    const d = doc(challenge('eu.anchors.c', 15, 5), challenge('eu.anchors.c', 15, 15));
    expect(nodeDone(d, node('eu.anchors.c'))).toBe(true);
  });
});

describe('pathProgress', () => {
  it('empty progress: first lesson available, the rest locked, challenges and exam open', () => {
    const p = progress(doc());
    expect(p.nodes.get('eu.anchors.1')).toBe('available');
    expect(p.nodes.get('eu.anchors.2')).toBe('locked');
    expect(p.nodes.get('eu.anchors.c')).toBe('available');
    expect(p.nodes.get('eu.atlantic.1')).toBe('locked');
    expect(p.nodes.get('eu.atlantic.c')).toBe('available');
    expect(p.nodes.get('eu.s1.x')).toBe('available');
    expect([...p.units]).toEqual([
      ['anchors', 'open'],
      ['atlantic', 'locked'],
      ['central', 'locked'],
    ]);
    expect(p.next?.id).toBe('eu.anchors.1');
  });

  it('lessons unlock one after another', () => {
    const p = progress(doc(lessonDone('eu.anchors.1'), lessonDone('eu.anchors.2')));
    expect(p.nodes.get('eu.anchors.1')).toBe('done');
    expect(p.nodes.get('eu.anchors.2')).toBe('done');
    expect(p.nodes.get('eu.anchors.3')).toBe('available');
    expect(p.nodes.get('eu.anchors.4')).toBe('locked');
    expect(p.next?.id).toBe('eu.anchors.3');
  });

  it('after the four lessons the next node is the challenge', () => {
    const d = doc(...[1, 2, 3, 4].map((n) => lessonDone(`eu.anchors.${n}`)));
    expect(progress(d).next?.id).toBe('eu.anchors.c');
    expect(progress(d).units.get('anchors')).toBe('open');
  });

  it('passing the challenge completes the unit even with no lesson done ("Ya me lo sé")', () => {
    const p = progress(doc(challenge('eu.anchors.c', 15, 15)));
    expect(p.units.get('anchors')).toBe('completed');
    expect(p.units.get('atlantic')).toBe('open');
    expect(p.nodes.get('eu.anchors.1')).toBe('done');
    expect(p.nodes.get('eu.atlantic.1')).toBe('available');
    expect(p.next?.id).toBe('eu.atlantic.1');
  });

  it('a failed challenge completes nothing', () => {
    const p = progress(doc(challenge('eu.anchors.c', 15, 3)));
    expect(p.units.get('anchors')).toBe('open');
    expect(p.next?.id).toBe('eu.anchors.1');
  });

  it('the review node sits between the fourth lesson and the challenge', () => {
    const d = doc(
      challenge('eu.anchors.c', 15, 15),
      ...[1, 2, 3, 4].map((n) => lessonDone(`eu.atlantic.${n}`)),
    );
    expect(progress(d).next?.id).toBe('eu.atlantic.r');
  });

  it('passing the section exam completes the three units', () => {
    const p = progress(doc(challenge('eu.s1.x', 24, 20)));
    expect([...p.units.values()]).toEqual(['completed', 'completed', 'completed']);
    expect(p.nodes.get('eu.s1.x')).toBe('done');
    expect(p.nodes.get('eu.central.4')).toBe('done');
    expect(p.next).toBeNull();
  });

  it('with the three units completed the next node is the exam, then nothing', () => {
    const units = ['anchors', 'atlantic', 'central'].map((u) => challenge(`eu.${u}.c`, 15, 15));
    expect(progress(doc(...units)).next?.id).toBe('eu.s1.x');
    expect(progress(doc(...units, challenge('eu.s1.x', 24, 24))).next).toBeNull();
  });

  it('the same node completed on two devices is done once, without conflict', () => {
    const d = doc(lessonDone('eu.anchors.1'), lessonDone('eu.anchors.1'));
    expect(progress(d).nodes.get('eu.anchors.1')).toBe('done');
    expect(progress(d).next?.id).toBe('eu.anchors.2');
  });

  it('sessions of nodes this path does not know are ignored', () => {
    const p = progress(doc(lessonDone('as.anchors.1'), challenge('eu.nordic.c', 15, 15)));
    expect(p.next?.id).toBe('eu.anchors.1');
  });

  it('gold: completed and every eligible item of the unit mastered', () => {
    const drill = (format: Format, day: number): LessonSession =>
      session(
        'eu.anchors.4',
        'fix',
        ANCHORS.length,
        ANCHORS.map((e) => [e, 0, format] as const),
        day,
      );
    const days = [1, 2, 4, 8];
    const sessions = [
      challenge('eu.anchors.c', 15, 15),
      ...days.map((d) => drill('tf', d)),
      ...days.map((d, n) => drill(n === 1 ? 'cf' : 'fc', d)),
      ...days.map((d, n) => drill(n === 1 ? 'ck' : 'kc', d)),
    ];
    const withoutShape = doc(...sessions);
    expect(progress(withoutShape, deriveItems(withoutShape)).units.get('anchors')).toBe(
      'completed',
    );
    const all = doc(...sessions, ...days.map((d) => drill('pl', d)));
    const items = deriveItems(all);
    // GBR is not in the shape pool of this test: it must not block the gold unit.
    expect(progress(all, items).units.get('anchors')).toBe('gold');
  });
});
