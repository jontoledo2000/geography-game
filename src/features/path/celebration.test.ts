import { describe, expect, it } from 'vitest';
import { itemKey, type ItemState } from '../../core/learning/mastery.ts';
import type { LessonAnswer, ProgressDoc } from '../../core/learning/progress.ts';
import { SKILLS, type Skill } from '../../core/learning/skills.ts';
import type { PathProgress, UnitState } from '../../core/lesson/path.ts';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import { EUROPE_PATH } from '../../data/paths.ts';
import {
  celebrationOf,
  formatCoordinate,
  STAMP_PLACES,
  type CelebrationInput,
} from './celebration.ts';
import type { LessonOutcome } from './flow.ts';

const ANCHORS = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'];
const ALL = EUROPE_GROUPS.groups
  .filter((g) => ['anchors', 'atlantic', 'central'].includes(g.id))
  .flatMap((g) => g.countryIds);
const pools = Object.fromEntries(SKILLS.map((s) => [s, ALL])) as unknown as Record<
  Skill,
  readonly string[]
>;

const progressOf = (units: Record<string, UnitState>): PathProgress => ({
  nodes: new Map(),
  units: new Map(Object.entries(units)),
  next: null,
});
const OPEN = { anchors: 'open', atlantic: 'locked', central: 'locked' } as const;
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 10, 10);
const session = (n: string, t: number, x = 'lesson') => ({
  i: `s${n}${t}`,
  t,
  z: 0,
  m: 'mixed' as const,
  g: 'europe-extended',
  s: '1',
  v: 1,
  x,
  o: 'path' as const,
  n,
  q: 1,
  a: [['ESP', 0, 0, 'tf', 0]] as LessonAnswer[],
});
const doc = (sessions: ReturnType<typeof session>[]): ProgressDoc =>
  ({ schema: 2, sessions }) as unknown as ProgressDoc;
const mastered: ItemState = {
  box: 4,
  lastPromotionDay: 0,
  dueDay: 99,
  intervalDays: 16,
  lastCountedOutcome: 0,
  toCheck: false,
  strongFirst: true,
  firstInDirection: [true, true],
  answers: 4,
  counted: 4,
};
const result = { passed: true, firstTry: 13, needed: 12, total: 15, failed: [] };
const passedUnit: LessonOutcome = { kind: 'passed', unitId: 'anchors', sectionId: 's1', result };

const input = (over: Partial<CelebrationInput>): CelebrationInput => ({
  outcome: passedUnit,
  before: progressOf(OPEN),
  after: progressOf({ ...OPEN, anchors: 'completed', atlantic: 'open' }),
  path: EUROPE_PATH,
  groups: EUROPE_GROUPS,
  doc: doc([session('eu.anchors.1', T0), session('eu.anchors.c', T0 + DAY)]),
  items: new Map(),
  pools,
  ...over,
});

describe('celebrationOf', () => {
  it('a passed unit challenge celebrates the unit as completed, with its three figures', () => {
    expect(celebrationOf(input({}))).toEqual({
      kind: 'unit',
      id: 'anchors',
      section: 1,
      stage: 1,
      level: 'completed',
      countries: 5,
      firstTry: { right: 13, total: 15 },
      days: 2,
      mastered: 0,
      items: 20,
    });
  });

  it('counts the distinct local days of the unit’s own sessions only', () => {
    const c = celebrationOf(
      input({
        doc: doc([
          session('eu.anchors.1', T0),
          session('eu.anchors.2', T0 + 3_600_000),
          session('eu.atlantic.1', T0 + 2 * DAY),
          session('eu.practice.flag', T0 + 3 * DAY, 'practice'),
          session('eu.anchors.c', T0 + 4 * DAY, 'challenge'),
        ]),
      }),
    );
    expect(c?.days).toBe(2);
  });

  it('counts what of the unit is already mastered, out of every item it has', () => {
    const items = new Map([
      [itemKey('ESP', 'location'), mastered],
      [itemKey('FRA', 'flag'), mastered],
      [itemKey('POL', 'flag'), mastered],
    ]);
    const c = celebrationOf(input({ items }));
    expect([c?.mastered, c?.items]).toEqual([2, 20]);
  });

  it('a passed challenge of a unit that is all mastered celebrates it as gold', () => {
    const c = celebrationOf(input({ after: progressOf({ ...OPEN, anchors: 'gold' }) }));
    expect(c?.level).toBe('gold');
  });

  it('a passed section exam celebrates the section, completed unless every unit is gold', () => {
    const exam: LessonOutcome = { kind: 'passed', unitId: null, sectionId: 's1', result };
    const completed = progressOf({ anchors: 'gold', atlantic: 'completed', central: 'completed' });
    const c = celebrationOf(input({ outcome: exam, after: completed }));
    expect(c).toMatchObject({ kind: 'section', id: 's1', section: 1, stage: null });
    expect(c).toMatchObject({ level: 'completed', countries: ALL.length });
    const gold = progressOf({ anchors: 'gold', atlantic: 'gold', central: 'gold' });
    expect(celebrationOf(input({ outcome: exam, after: gold }))?.level).toBe('gold');
  });

  it('any other session that turns a completed unit gold celebrates that gold', () => {
    const before = progressOf({ anchors: 'completed', atlantic: 'open', central: 'locked' });
    const after = progressOf({ anchors: 'gold', atlantic: 'open', central: 'locked' });
    const c = celebrationOf(input({ outcome: { kind: 'lesson' }, before, after }));
    expect(c).toMatchObject({ kind: 'unit', id: 'anchors', level: 'gold', firstTry: null });
  });

  it('a failed challenge or exam keeps its failure screen, even if it gilds a unit', () => {
    const failed: LessonOutcome = { kind: 'failed', result: { ...result, passed: false } };
    const before = progressOf({
      anchors: 'completed',
      atlantic: 'completed',
      central: 'completed',
    });
    const after = progressOf({ anchors: 'gold', atlantic: 'completed', central: 'completed' });
    expect(celebrationOf(input({ outcome: failed, before, after }))).toBeNull();
  });

  it('nothing to celebrate: a plain lesson, a failed challenge, a gold that was already there', () => {
    const lesson: LessonOutcome = { kind: 'lesson' };
    expect(celebrationOf(input({ outcome: lesson, after: progressOf(OPEN) }))).toBeNull();
    const failed: LessonOutcome = { kind: 'failed', result: { ...result, passed: false } };
    expect(celebrationOf(input({ outcome: failed, after: progressOf(OPEN) }))).toBeNull();
    const gold = progressOf({ anchors: 'gold', atlantic: 'open', central: 'locked' });
    expect(celebrationOf(input({ outcome: lesson, before: gold, after: gold }))).toBeNull();
  });
});

describe('stamp coordinates', () => {
  it('formats degrees and minutes with hemispheres', () => {
    expect(formatCoordinate(47.0407, 4.8844)).toBe('47°02′N 4°53′E');
    expect(formatCoordinate(48.9803, -0.0024)).toBe('48°59′N 0°00′W');
    expect(formatCoordinate(-33.5, -70.25)).toBe('33°30′S 70°15′W');
  });

  it('every unit and section of the path has a place for its stamp', () => {
    for (const s of EUROPE_PATH.sections) {
      expect(STAMP_PLACES[s.id]).toBeDefined();
      for (const u of s.unitIds) expect(STAMP_PLACES[u]).toBeDefined();
    }
  });
});

it('ANCHORS fixture matches the data', () => {
  expect(EUROPE_GROUPS.groups.find((g) => g.id === 'anchors')?.countryIds).toEqual(ANCHORS);
});
