import { describe, expect, it } from 'vitest';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended } from '../../data/gameSets.ts';
import { EUROPE_PATH } from '../../data/paths.ts';
import { FORMATS, type Format } from '../learning/formats.ts';
import { deriveItems, itemKey, levelOf, type ItemState } from '../learning/mastery.ts';
import type { LessonSession, Outcome, ProgressDoc } from '../learning/progress.ts';
import { SKILLS, skillPool, type Skill } from '../learning/skills.ts';
import { answeredEntities, formatOf, plannedAnswers, type Exercise } from './exercise.ts';
import { LESSON_RULES, pathNodes, type PathNode } from './path.ts';
import {
  buildFix,
  buildNode,
  buildPractice,
  earlierPicks,
  type BuildContext,
} from './templates.ts';

const DATA = { dataset: europe, flags: flagsData, capitals: capitalsData };
const POOLS = Object.fromEntries(
  SKILLS.map((s) => [s, skillPool(s, europeExtended, europe, DATA)]),
) as Record<Skill, readonly string[]>;
const NODES = pathNodes(EUROPE_PATH);
const node = (id: string): PathNode => NODES.find((n) => n.id === id)!;
const ANCHORS = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'];
const ATLANTIC = ['PRT', 'IRL', 'BEL', 'NLD', 'LUX'];
const CENTRAL = ['POL', 'CZE', 'SVK', 'AUT', 'CHE', 'HUN'];
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1, 9);
const TODAY = Math.floor((T0 + 3_600_000) / DAY) + 9;

const ctx = (items: ReadonlyMap<string, ItemState> = new Map(), seed = 5): BuildContext => ({
  path: EUROPE_PATH,
  groups: EUROPE_GROUPS,
  base: europeExtended,
  data: DATA,
  pools: POOLS,
  items,
  day: TODAY,
  seed,
});

let counter = 0;
/** Items after answering `format` about `entities` on `day` (1-based) with `outcome`. */
function answered(
  entities: readonly string[],
  format: Format,
  day: number,
  outcome: Outcome = 0,
): LessonSession {
  return {
    i: `t${(counter++).toString(36).padStart(7, '0')}`,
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
const itemsOf = (...sessions: LessonSession[]) =>
  deriveItems({ schema: 2, sessions } satisfies ProgressDoc);
/** The user has seen Anclas in the three skills (learning) and knows nothing else. */
const afterAnchors = () =>
  itemsOf(answered(ANCHORS, 'tf', 1), answered(ANCHORS, 'fc', 1), answered(ANCHORS, 'kc', 1));

const kinds = (list: readonly Exercise[]) =>
  list.map((e) => formatOf(e) ?? `present:${e.kind === 'present' ? e.show : ''}`);
const count = (list: readonly Exercise[], format: string) =>
  kinds(list).filter((k) => k === format).length;
const skillOf = (e: Exercise): Skill | null => {
  const f = formatOf(e);
  return f ? FORMATS[f].skill : null;
};
const assisted = (e: Exercise) => {
  const f = formatOf(e);
  return f !== null && FORMATS[f].assisted;
};
const entitiesOf = (list: readonly Exercise[]) => list.flatMap(answeredEntities);

describe('unit templates: Anclas for a new user', () => {
  it('lesson 1: 2 presentations, 4 th, 1 mn2, then tf of the five; 10 planned answers', () => {
    const list = buildNode(node('eu.anchors.1'), ctx());
    expect(kinds(list)).toEqual([
      'present:location',
      'th',
      'present:location',
      'th',
      'th',
      'th',
      'mn2',
      'tf',
      'tf',
      'tf',
      'tf',
      'tf',
    ]);
    expect(plannedAnswers(list)).toBe(10);
    expect(entitiesOf(list.slice(7)).sort()).toEqual([...ANCHORS].sort());
  });

  it('review B: every new country gets a helped answer before its unaided tap (none Sabido on day 1)', () => {
    const list = buildNode(node('eu.anchors.1'), ctx());
    const firstTf = list.findIndex((e) => formatOf(e) === 'tf');
    const helped = new Set(entitiesOf(list.slice(0, firstTf).filter(assisted)));
    expect([...helped].sort()).toEqual([...ANCHORS].sort());
    // Answering the whole lesson right on day 1 leaves every country learning, none known.
    const a = list.flatMap((e) => {
      const f = formatOf(e);
      return f ? answeredEntities(e).map((id) => [id, 0, 0, f, 0] as const) : [];
    });
    const session = {
      ...answered([], 'tf', 1),
      x: 'lesson' as const,
      n: 'eu.anchors.1',
      q: a.length,
      a,
    };
    const items = itemsOf(session);
    for (const id of ANCHORS)
      expect(levelOf(items.get(itemKey(id, 'location')), 'location')).toBe('learning');
  });

  it('lesson 1 presents every country before asking about it', () => {
    const list = buildNode(node('eu.anchors.1'), ctx());
    const shown = new Set<string>();
    for (const e of list) {
      if (e.kind === 'present') e.entities.forEach((id) => shown.add(id));
      else for (const id of answeredEntities(e)) expect(shown.has(id)).toBe(true);
    }
    expect([...shown].sort()).toEqual([...ANCHORS].sort());
  });

  it('th candidates are countries already presented and include the answer', () => {
    const list = buildNode(node('eu.anchors.1'), ctx());
    const shown = new Set<string>();
    for (const e of list) {
      if (e.kind === 'present') e.entities.forEach((id) => shown.add(id));
      if (e.kind === 'tap' && e.format === 'th') {
        expect(e.candidates!.length).toBeGreaterThanOrEqual(2);
        expect(e.candidates).toContain(e.entity);
        expect(e.candidates!.every((id) => shown.has(id))).toBe(true);
      }
    }
  });

  it('lesson 2: every flag is presented before its first flag question; ends with a match of 5', () => {
    const list = buildNode(node('eu.anchors.2'), ctx(afterAnchors()));
    const flagItems = itemsOf(answered(ANCHORS, 'tf', 1));
    const fresh = buildNode(node('eu.anchors.2'), ctx(flagItems));
    const shown = new Set<string>();
    for (const e of fresh) {
      if (e.kind === 'present' && e.show === 'flag') e.entities.forEach((id) => shown.add(id));
      else if (skillOf(e) === 'flag') {
        for (const id of answeredEntities(e)) expect(shown.has(id)).toBe(true);
      }
    }
    expect(fresh.at(-1)).toMatchObject({ kind: 'match', format: 'mf' });
    expect([...answeredEntities(fresh.at(-1)!)].sort()).toEqual([...ANCHORS].sort());
    expect(count(fresh, 'present:flag')).toBeGreaterThanOrEqual(2);
    expect(count(fresh, 'fm')).toBeGreaterThanOrEqual(1);
    // Every country gets at least one independent flag question.
    const independent = fresh.filter((e) => skillOf(e) === 'flag' && !assisted(e));
    expect(new Set(entitiesOf(independent)).size).toBe(5);
    expect(list.length).toBeGreaterThan(0);
  });

  it('lesson 2 warms up with a location question, lesson 3 with a flag question', () => {
    const items = itemsOf(answered(ANCHORS, 'tf', 1));
    expect(formatOf(buildNode(node('eu.anchors.2'), ctx(items))[0]!)).toBe('tf');
    expect(skillOf(buildNode(node('eu.anchors.3'), ctx(items))[0]!)).toBe('flag');
  });

  it('lesson 3: capitals presented, both directions asked, capital → map used, ends with a match', () => {
    const list = buildNode(node('eu.anchors.3'), ctx(itemsOf(answered(ANCHORS, 'tf', 1))));
    expect(count(list, 'present:capital')).toBeGreaterThanOrEqual(2);
    expect(count(list, 'kc') + count(list, 'km')).toBeGreaterThanOrEqual(1);
    expect(count(list, 'ck')).toBeGreaterThanOrEqual(1);
    expect(count(list, 'km')).toBeGreaterThanOrEqual(1);
    expect(list.at(-1)).toMatchObject({ kind: 'match', format: 'mk' });
    const independent = list.filter((e) => skillOf(e) === 'capital' && !assisted(e));
    expect(new Set(entitiesOf(independent)).size).toBe(5);
  });

  it('lesson 4 starts with place of the five and asks every country twice more, unaided', () => {
    const list = buildNode(node('eu.anchors.4'), ctx(afterAnchors()));
    expect(list[0]).toEqual({ kind: 'place', entities: ANCHORS });
    const rest = list.slice(1);
    expect(rest.every((e) => !assisted(e) && e.kind !== 'present')).toBe(true);
    for (const id of ANCHORS) {
      const mine = rest.filter((e) => answeredEntities(e).includes(id));
      expect(mine).toHaveLength(2);
      expect(new Set(mine.map(skillOf)).size).toBe(2);
    }
  });

  it('challenge: 15 independent exercises, 5 per skill, no presentation', () => {
    const list = buildNode(node('eu.anchors.c'), ctx());
    expect(plannedAnswers(list)).toBe(15);
    expect(list.every((e) => e.kind !== 'present' && !assisted(e))).toBe(true);
    for (const skill of ['location', 'flag', 'capital'] as const) {
      const mine = list.filter((e) => skillOf(e) === skill);
      expect(entitiesOf(mine).sort()).toEqual([...ANCHORS].sort());
    }
    expect(list.filter((e) => skillOf(e) === 'location').every((e) => formatOf(e) === 'tf')).toBe(
      true,
    );
  });
});

describe('unit templates: what the user already knows', () => {
  const knownFlags = () => itemsOf(answered(ANCHORS, 'fc', 1), answered(ANCHORS, 'cf', 2));

  it('known flags are neither presented nor asked with help', () => {
    const list = buildNode(node('eu.anchors.2'), ctx(knownFlags()));
    expect(count(list, 'present:flag')).toBe(0);
    expect(list.some((e) => skillOf(e) === 'flag' && assisted(e) && e.kind !== 'match')).toBe(
      false,
    );
    expect(new Set(entitiesOf(list.filter((e) => skillOf(e) === 'flag'))).size).toBe(5);
  });

  it('assisted single-answer formats are used only for entities not yet known in that skill', () => {
    const items = itemsOf(answered(['ESP', 'FRA'], 'tf', 1));
    const list = buildNode(node('eu.anchors.1'), ctx(items));
    const helped = list.filter((e) => (e.kind === 'tap' || e.kind === 'choice') && assisted(e));
    expect(entitiesOf(helped).some((id) => id === 'ESP' || id === 'FRA')).toBe(false);
    const presented = list.flatMap((e) => (e.kind === 'present' ? e.entities : []));
    expect(presented.sort()).toEqual(['DEU', 'GBR', 'ITA']);
  });

  it('a unit the user fully knows still asks every country once, unaided', () => {
    const items = itemsOf(answered(ANCHORS, 'tf', 1));
    const list = buildNode(node('eu.anchors.1'), ctx(items));
    expect(kinds(list)).toEqual(['tf', 'tf', 'tf', 'tf', 'tf']);
  });
});

describe('unit templates: units with history', () => {
  it('lesson 1 of Atlántico starts with an unaided exercise about an Anclas country', () => {
    const first = buildNode(node('eu.atlantic.1'), ctx(afterAnchors()))[0]!;
    expect(formatOf(first)).toBe('tf');
    expect(ANCHORS).toContain(answeredEntities(first)[0]);
  });

  it('earlierPicks prefers a recent error, then a due item, then the weakest', () => {
    const items = itemsOf(
      answered(['ESP', 'FRA', 'ITA', 'DEU', 'GBR'], 'tf', 1),
      answered(['FRA'], 'tf', 4),
      answered(['DEU'], 'tf', 9, 2),
      answered(['GBR'], 'tf', 9),
    );
    // DEU: error on day 9. ESP, ITA: box 2, due since day 4. FRA: box 3, due on day 11.
    const picks = earlierPicks(node('eu.atlantic.1'), ctx(items), 'location', 5);
    expect(picks[0]).toBe('DEU');
    expect(picks.slice(1, 3).sort()).toEqual(['ESP', 'ITA']);
    expect(picks.slice(3).sort()).toEqual(['FRA', 'GBR']);
  });

  it('earlierPicks falls back to earlier countries the user has never seen, and never throws', () => {
    expect(earlierPicks(node('eu.atlantic.1'), ctx(), 'location', 2)).toEqual(['ESP', 'FRA']);
    expect(earlierPicks(node('eu.anchors.1'), ctx(), 'location', 2)).toEqual([]);
  });

  it('the Atlántico challenge has 15 + 3 exercises; the 3 are about Anclas, one per skill', () => {
    const list = buildNode(node('eu.atlantic.c'), ctx(afterAnchors()));
    expect(plannedAnswers(list)).toBe(15 + LESSON_RULES.earlierInChallenge);
    const earlier = list.filter((e) => ANCHORS.includes(answeredEntities(e)[0]!));
    expect(earlier.map(skillOf).sort()).toEqual(['capital', 'flag', 'location']);
    expect(list.every((e) => !assisted(e))).toBe(true);
  });

  it('the Centro challenge has 18 + 3 exercises', () => {
    expect(plannedAnswers(buildNode(node('eu.central.c'), ctx(afterAnchors())))).toBe(21);
  });

  it('review of Atlántico: a place block of 3 and 8 unaided exercises, none about Atlántico', () => {
    const list = buildNode(node('eu.atlantic.r'), ctx(afterAnchors()));
    expect(plannedAnswers(list)).toBe(LESSON_RULES.reviewSize + LESSON_RULES.reviewPlace);
    expect(list.every((e) => !assisted(e) && e.kind !== 'present')).toBe(true);
    expect(entitiesOf(list).every((id) => ANCHORS.includes(id))).toBe(true);
    expect(new Set(list.map(skillOf))).toEqual(new Set(['location', 'flag', 'capital', 'shape']));
  });

  it('review C-1: the review places earlier countries, so shapes can reach Dominado on the path', () => {
    const list = buildNode(node('eu.central.r'), ctx(afterAnchors()));
    const place = list.find((e) => e.kind === 'place');
    expect(place && place.kind === 'place' && place.entities.length).toBe(LESSON_RULES.reviewPlace);
    expect(list[0]!.kind).toBe('place');
  });

  it('review for a user who skipped ahead and has seen nothing still works', () => {
    const list = buildNode(node('eu.atlantic.r'), ctx());
    expect(plannedAnswers(list)).toBeGreaterThan(0);
    expect(entitiesOf(list).every((id) => ANCHORS.includes(id))).toBe(true);
  });

  it('lesson 4 of Atlántico interleaves unaided exercises about Anclas', () => {
    const list = buildNode(node('eu.atlantic.4'), ctx(afterAnchors()));
    const earlier = list.filter(
      (e) => e.kind !== 'place' && ANCHORS.includes(answeredEntities(e)[0]!),
    );
    expect(earlier.length).toBeGreaterThanOrEqual(2);
    expect(earlier.every((e) => !assisted(e))).toBe(true);
  });

  it('flag options contrast with earlier units: Ireland offers Italy, the Netherlands Luxembourg', () => {
    const offered = (entity: string) => {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 12; seed++) {
        const list = buildNode(node('eu.atlantic.2'), ctx(afterAnchors(), seed));
        for (const e of list) {
          if (
            e.kind === 'choice' &&
            e.entity === entity &&
            (e.format === 'fc' || e.format === 'cf')
          ) {
            e.options.forEach((o) => seen.add(o));
          }
        }
      }
      return seen;
    };
    expect(offered('IRL').has('ITA')).toBe(true);
    expect(offered('NLD').has('LUX')).toBe(true);
  });
});

describe('section exam', () => {
  it('24 unaided exercises, 8 per skill, every one of the 16 countries at least once', () => {
    const list = buildNode(node('eu.s1.x'), ctx());
    expect(plannedAnswers(list)).toBe(LESSON_RULES.examSize);
    expect(list.every((e) => !assisted(e) && e.kind !== 'present' && e.kind !== 'place')).toBe(
      true,
    );
    for (const skill of ['location', 'flag', 'capital'] as const) {
      expect(list.filter((e) => skillOf(e) === skill)).toHaveLength(8);
    }
    expect(new Set(entitiesOf(list))).toEqual(new Set([...ANCHORS, ...ATLANTIC, ...CENTRAL]));
  });
});

describe('templates: robustness', () => {
  it('no node of the path throws or comes out empty, for a new user and several seeds', () => {
    for (const n of NODES) {
      for (const seed of [1, 2, 3]) {
        const list = buildNode(n, ctx(new Map(), seed));
        expect(plannedAnswers(list)).toBeGreaterThan(0);
      }
    }
  });

  it('only asks what the skill pool allows, and never places a non-placeable country', () => {
    const pools = { ...POOLS, shape: POOLS.shape.filter((id) => id !== 'GBR'), capital: [] };
    for (const n of NODES) {
      const list = buildNode(n, { ...ctx(), pools });
      for (const e of list) {
        const skill = skillOf(e);
        if (!skill) continue;
        for (const id of answeredEntities(e)) expect(pools[skill]).toContain(id);
      }
    }
    const mix = buildNode(node('eu.anchors.4'), { ...ctx(), pools: { ...POOLS, shape: [] } });
    expect(mix.some((e) => e.kind === 'place')).toBe(false);
  });

  it('every choice has at least two options and its right answer among them', () => {
    for (const n of NODES) {
      for (const e of buildNode(n, ctx())) {
        if (e.kind !== 'choice') continue;
        expect(e.options.length).toBeGreaterThanOrEqual(2);
        expect(e.options).toContain(e.correctId);
      }
    }
  });

  it('same context and seed → same exercises; another seed → another lesson', () => {
    const a = buildNode(node('eu.anchors.4'), ctx(afterAnchors(), 9));
    expect(buildNode(node('eu.anchors.4'), ctx(afterAnchors(), 9))).toEqual(a);
    expect(buildNode(node('eu.anchors.4'), ctx(afterAnchors(), 10))).not.toEqual(a);
  });

  it('no country is asked twice in a row outside presentations (when it can be avoided)', () => {
    for (const id of ['eu.anchors.4', 'eu.anchors.c', 'eu.atlantic.c', 'eu.s1.x']) {
      const list = buildNode(node(id), ctx(afterAnchors())).filter(
        (e) => e.kind === 'tap' || e.kind === 'choice',
      );
      for (let n = 1; n < list.length; n++) {
        expect(answeredEntities(list[n]!)[0]).not.toBe(answeredEntities(list[n - 1]!)[0]);
      }
    }
  });
});

describe('buildFix', () => {
  it('at most 6 exercises: an assisted and an unaided one per failed item', () => {
    const failed = [
      { entity: 'ESP', skill: 'location' },
      { entity: 'FRA', skill: 'flag' },
      { entity: 'ITA', skill: 'capital' },
      { entity: 'DEU', skill: 'flag' },
    ] as const;
    const list = buildFix(failed, node('eu.anchors.c'), ctx());
    expect(list).toHaveLength(LESSON_RULES.fixSize);
    expect(kinds(list)).toEqual(['th', 'tf', 'fc2', 'cf', 'kc2', 'ck']);
    expect(entitiesOf(list)).toEqual(['ESP', 'ESP', 'FRA', 'FRA', 'ITA', 'ITA']);
  });

  it('nothing to fix → no exercises', () => {
    expect(buildFix([], node('eu.anchors.c'), ctx())).toEqual([]);
  });
});

describe('buildPractice', () => {
  const seenFlags = () => itemsOf(answered(ANCHORS, 'fc', 1));

  it('new countries are presented, asked with help, and then asked without it', () => {
    const list = buildPractice(
      'flag',
      { review: ANCHORS, fresh: ['PRT', 'IRL'] },
      ctx(seenFlags()),
    );
    expect(list[0]).toEqual({ kind: 'present', entities: ['PRT', 'IRL'], show: 'flag' });
    expect(kinds(list).slice(1, 3)).toEqual(['fc2', 'fc2']);
    expect(entitiesOf(list.slice(1, 3))).toEqual(['PRT', 'IRL']);
    const rest = list.slice(3);
    expect(rest.every((e) => skillOf(e) === 'flag' && !assisted(e))).toBe(true);
    expect(entitiesOf(rest).sort()).toEqual([...ANCHORS, 'IRL', 'PRT'].sort());
  });

  it('review countries are never presented nor helped', () => {
    const list = buildPractice('capital', { review: ANCHORS, fresh: [] }, ctx());
    expect(list.every((e) => e.kind !== 'present' && !assisted(e))).toBe(true);
    expect(list.every((e) => skillOf(e) === 'capital')).toBe(true);
    expect(entitiesOf(list).sort()).toEqual([...ANCHORS].sort());
  });

  it('location: new countries are tapped among the highlighted new ones first', () => {
    const list = buildPractice('location', { review: [], fresh: ['ESP', 'FRA', 'ITA'] }, ctx());
    expect(kinds(list).slice(0, 4)).toEqual(['present:location', 'th', 'th', 'th']);
    for (const e of list.slice(1, 4)) {
      expect(e.kind === 'tap' && e.candidates).toEqual(['ESP', 'FRA', 'ITA']);
    }
    expect(list.slice(4).every((e) => !assisted(e))).toBe(true);
  });

  it('a single new country and nothing else still gives a practice without throwing', () => {
    for (const skill of ['location', 'flag', 'capital'] as const) {
      const list = buildPractice(skill, { review: [], fresh: ['ESP'] }, ctx());
      expect(plannedAnswers(list)).toBeGreaterThan(0);
    }
  });

  it('countries outside the skill pool are left out; nothing to ask → no exercises', () => {
    const pools = { ...POOLS, capital: ['ESP'] };
    const list = buildPractice('capital', { review: ['FRA'], fresh: ['ESP'] }, { ...ctx(), pools });
    expect(new Set(entitiesOf(list))).toEqual(new Set(['ESP']));
    expect(buildPractice('flag', { review: [], fresh: [] }, ctx())).toEqual([]);
  });

  it('same picks and seed → same practice', () => {
    const picks = { review: ANCHORS, fresh: ['PRT'] };
    expect(buildPractice('flag', picks, ctx(seenFlags(), 3))).toEqual(
      buildPractice('flag', picks, ctx(seenFlags(), 3)),
    );
  });
});

describe('review B-1: flag/capital → map only after the location was asked', () => {
  it('review C-3: lessons 2 and 3 ask flag/capital → map only of located countries', () => {
    // E.g. a user who passed the exam: only Spain's location is in the log.
    const items = itemsOf(answered(['ESP'], 'tf', 1));
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (const id of ['eu.anchors.2', 'eu.anchors.3']) {
        const map = buildNode(node(id), ctx(items, seed)).filter((e) => {
          const f = formatOf(e);
          return f === 'fm' || f === 'km';
        });
        expect(map.flatMap(answeredEntities).every((x) => x === 'ESP')).toBe(true);
      }
    }
  });

  const mapFormats = (list: readonly Exercise[], located: ReadonlySet<string>) =>
    list.filter((e) => {
      const f = formatOf(e);
      return (f === 'fm' || f === 'km') && !located.has(answeredEntities(e)[0]!);
    });
  it('a flag practice and a capital practice for a new user never use fm/km', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (const skill of ['flag', 'capital'] as const) {
        const list = buildPractice(
          skill,
          { review: [], fresh: ['ESP', 'FRA', 'ITA'] },
          ctx(new Map(), seed),
        );
        expect(mapFormats(list, new Set())).toEqual([]);
      }
    }
  });
  it('the exam and a skipped challenge for a new user never use fm/km', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      expect(mapFormats(buildNode(node('eu.s1.x'), ctx(new Map(), seed)), new Set())).toEqual([]);
      expect(mapFormats(buildNode(node('eu.anchors.c'), ctx(new Map(), seed)), new Set())).toEqual(
        [],
      );
    }
  });
  it('after Anclas the challenge may still ask flag → map about Anclas countries', () => {
    const lists = [1, 2, 3, 4, 5, 6].map((seed) =>
      buildNode(node('eu.anchors.c'), ctx(afterAnchors(), seed)),
    );
    expect(lists.some((l) => l.some((e) => formatOf(e) === 'fm' || formatOf(e) === 'km'))).toBe(
      true,
    );
  });
});
