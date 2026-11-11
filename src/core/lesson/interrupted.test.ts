import { describe, expect, it } from 'vitest';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended } from '../../data/gameSets.ts';
import { EUROPE_PATH } from '../../data/paths.ts';
import { deriveItems, levelOf } from '../learning/mastery.ts';
import type { LessonAnswer, LessonSession, ProgressDoc } from '../learning/progress.ts';
import { SKILLS, skillPool, type Skill } from '../learning/skills.ts';
import { answeredEntities, formatOf, plannedAnswers } from './exercise.ts';
import { nodeDone, pathNodes } from './path.ts';
import { buildNode } from './templates.ts';

/**
 * Interrupted lessons (no resume yet, by decision): the answers given stay in the log, the node is
 * not completed, and playing the lesson again the same day does not inflate mastery.
 */
const DATA = { dataset: europe, flags: flagsData, capitals: capitalsData };
const POOLS = Object.fromEntries(
  SKILLS.map((s) => [s, skillPool(s, europeExtended, europe, DATA)]),
) as Record<Skill, readonly string[]>;
const T0 = Date.UTC(2026, 10, 11, 9);
const node = pathNodes(EUROPE_PATH).find((n) => n.id === 'eu.anchors.1')!;
const exercises = buildNode(node, {
  path: EUROPE_PATH,
  groups: EUROPE_GROUPS,
  base: europeExtended,
  data: DATA,
  pools: POOLS,
  items: new Map(),
  day: Math.floor(T0 / 86_400_000),
  seed: 3,
});
/** Every exercise answered right at once, in order. */
const allRight: LessonAnswer[] = exercises.flatMap((e) => {
  const f = formatOf(e);
  return f ? answeredEntities(e).map((id): LessonAnswer => [id, 0, 0, f, 0]) : [];
});
const session = (i: string, minutes: number, a: readonly LessonAnswer[]): LessonSession => ({
  i,
  t: T0 + minutes * 60_000,
  z: -60,
  m: 'mixed',
  g: 'europe-extended',
  s: '3',
  v: 1,
  x: 'lesson',
  o: 'path',
  n: node.id,
  q: plannedAnswers(exercises),
  a,
});
const doc = (...sessions: LessonSession[]): ProgressDoc => ({ schema: 2, sessions });

describe('an interrupted lesson', () => {
  const left = session('leftlesson0001', 0, allRight.slice(0, 6));
  const again = session('againlesson001', 10, allRight);

  it('keeps the answers given and does not complete the node', () => {
    expect(left.a.length).toBe(6);
    expect(nodeDone(doc(left), node)).toBe(false);
    expect(nodeDone(doc(left, again), node)).toBe(true);
  });

  it('played again the same day gives exactly the mastery of one complete lesson', () => {
    const once = deriveItems(doc(again));
    const twice = deriveItems(doc(left, again));
    expect([...twice.keys()].sort()).toEqual([...once.keys()].sort());
    for (const [key, item] of twice) {
      const skill = key.split('|')[1] as Skill;
      expect(levelOf(item, skill)).toBe(levelOf(once.get(key), skill));
      // Identical item, except the raw answer statistics: the second start counts nothing more.
      expect({ ...item, answers: 0 }).toEqual({ ...once.get(key)!, answers: 0 });
      expect(levelOf(item, skill)).toBe('learning');
    }
  });
});
