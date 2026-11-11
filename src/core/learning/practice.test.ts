import { describe, expect, it } from 'vitest';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import type { Format } from './formats.ts';
import { deriveItems } from './mastery.ts';
import { practicePicks, PRACTICE_RULES } from './practice.ts';
import type { LessonSession, Outcome, ProgressDoc } from './progress.ts';
import type { Skill } from './skills.ts';
import type { LearningContext } from './practice.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1, 9);
const TODAY = Math.floor((T0 + 3_600_000) / DAY) + 9;
const ALL = EUROPE_GROUPS.groups.flatMap((g) => g.countryIds);
const POOLS: Record<Skill, readonly string[]> = {
  location: ALL,
  flag: ALL,
  capital: ALL,
  shape: ALL.filter((id) => !['RUS', 'VAT', 'MCO', 'SMR'].includes(id)),
};
let counter = 0;

function answered(
  entities: readonly string[],
  format: Format,
  day: number,
  outcome: Outcome = 0,
): LessonSession {
  return {
    i: `q${(counter++).toString(36).padStart(7, '0')}`,
    t: T0 + (day - 1) * DAY + counter * 1000,
    z: -60,
    m: 'mixed',
    g: 'europe-extended',
    s: '1',
    v: 1,
    x: 'fix',
    o: 'path',
    n: 'eu.anchors.4',
    q: entities.length,
    a: entities.map((e) => [e, outcome, outcome === 0 ? 0 : ['FRA'], format, 0] as const),
  };
}
function ctx(...sessions: LessonSession[]): LearningContext {
  const doc: ProgressDoc = { schema: 2, sessions };
  return { doc, items: deriveItems(doc), day: TODAY, pools: POOLS, groups: EUROPE_GROUPS };
}

describe('practicePicks', () => {
  it('rules: 10 questions, at most 3 new ones', () => {
    expect(PRACTICE_RULES).toMatchObject({ size: 10, newMax: 3 });
  });

  it('empty progress: only new countries, in didactic order starting with Anclas', () => {
    const p = practicePicks(ctx(), 'location');
    expect(p.review).toEqual([]);
    expect(p.fresh).toEqual(['ESP', 'FRA', 'ITA']);
  });

  it('a recent error comes first, then what is due, then the weakest', () => {
    const p = practicePicks(
      ctx(
        answered(['ESP', 'FRA', 'ITA', 'DEU', 'GBR'], 'tf', 1),
        answered(['FRA'], 'tf', 4),
        answered(['DEU'], 'tf', 9, 2),
        answered(['GBR'], 'tf', 9),
      ),
      'location',
    );
    expect(p.review[0]).toBe('DEU');
    expect(p.review.slice(1, 3).sort()).toEqual(['ESP', 'ITA']);
    expect(p.review.slice(3).sort()).toEqual(['FRA', 'GBR']);
    expect(p.fresh).toEqual(['PRT', 'IRL', 'BEL']);
  });

  it('with ten or more seen countries: at most 3 new ones and 10 in total', () => {
    const seen = ALL.slice(0, 12);
    const p = practicePicks(ctx(answered(seen, 'fc', 1)), 'flag');
    expect(p.fresh).toEqual(ALL.slice(12, 15));
    expect(p.review).toHaveLength(7);
    expect(new Set([...p.review, ...p.fresh]).size).toBe(10);
  });

  it('everything seen: ten review questions and nothing new', () => {
    const p = practicePicks(ctx(answered(ALL, 'kc', 1)), 'capital');
    expect(p.fresh).toEqual([]);
    expect(p.review).toHaveLength(10);
  });

  it('never picks a country outside the skill pool', () => {
    const p = practicePicks(ctx(answered(ALL, 'pl', 1)), 'shape');
    for (const id of [...p.review, ...p.fresh]) expect(POOLS.shape).toContain(id);
    const fresh = practicePicks({ ...ctx(), pools: { ...POOLS, shape: ['VAT', 'ESP'] } }, 'shape');
    expect(fresh.fresh).toEqual(['ESP', 'VAT']);
  });

  it('items of other skills do not count as seen', () => {
    const p = practicePicks(ctx(answered(['ESP', 'FRA'], 'tf', 1)), 'flag');
    expect(p.review).toEqual([]);
    expect(p.fresh).toEqual(['ESP', 'FRA', 'ITA']);
  });

  it('is deterministic and never repeats a country', () => {
    const c = ctx(answered(ALL.slice(0, 20), 'tf', 1));
    const a = practicePicks(c, 'location');
    expect(practicePicks(c, 'location')).toEqual(a);
    expect(new Set([...a.review, ...a.fresh]).size).toBe(a.review.length + a.fresh.length);
  });
});
