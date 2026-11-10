import { describe, expect, it } from 'vitest';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import { localDay } from './day.ts';
import { deriveItems } from './mastery.ts';
import type { AnswerTuple, ProgressDoc, SessionContext, SessionRecord } from './progress.ts';
import type { ModeId, Skill } from './skills.ts';
import {
  buildReview,
  groupQuestions,
  groupsStartedToday,
  nextGroup,
  recommend,
  reviewsAnsweredToday,
  type LearningContext,
} from './today.ts';

const BASE = Date.UTC(2026, 10, 7, 10);
const D0 = localDay(BASE, 0);
let counter = 0;

function at(
  d: number,
  m: ModeId,
  x: SessionContext,
  a: readonly AnswerTuple[],
  g = 'europe-extended',
): SessionRecord {
  counter += 1;
  return {
    i: `t${String(counter).padStart(6, '0')}`,
    t: BASE + d * 86_400_000 + counter,
    z: 0,
    m,
    g,
    s: '1',
    v: 1,
    x,
    o: 'today',
    a,
  };
}
const doc = (...sessions: SessionRecord[]): ProgressDoc => ({ schema: 2, sessions });
const ALL = EUROPE_GROUPS.groups.flatMap((g) => g.countryIds);
const pools: Record<Skill, readonly string[]> = {
  location: ALL,
  shape: ALL.filter((id) => !['RUS', 'VAT', 'MCO', 'SMR'].includes(id)),
  flag: ALL,
  capital: ALL,
};
const ctx = (d: ProgressDoc, day: number): LearningContext => ({
  doc: d,
  items: deriveItems(d),
  day: D0 + day,
  pools,
  groups: EUROPE_GROUPS,
});
const first = (ids: readonly string[]): AnswerTuple[] => ids.map((id) => [id, 0, 0]);
const firstDir = (ids: readonly string[], dir: 0 | 1 = 0): AnswerTuple[] =>
  ids.map((id) => [id, 0, 0, dir]);

/** §4.2: Lucía's day 1 (two guided groups). */
function luciaDay1(): SessionRecord[] {
  return [
    at(
      0,
      'locate',
      'guided',
      [
        ['ESP', 0, 0],
        ['FRA', 0, 0],
        ['ITA', 0, 0],
        ['DEU', 1, ['POL']],
        ['GBR', 0, 0],
      ],
      'group:anchors',
    ),
    at(
      0,
      'locate',
      'guided',
      [
        ['PRT', 0, 0],
        ['IRL', 1, ['GBR']],
        ['BEL', 1, ['NLD']],
        ['NLD', 0, 0],
        ['LUX', 2, ['BEL', 'NLD']],
      ],
      'group:atlantic',
    ),
  ];
}

describe('recommend', () => {
  it('fresh profile → the anchors group', () => {
    expect(recommend(ctx(doc(), 0))).toEqual({ kind: 'group', group: EUROPE_GROUPS.groups[0] });
  });

  it('§4.2: beginner day 2 → review of location [ESP, LUX, BEL, DEU, IRL]', () => {
    expect(recommend(ctx(doc(...luciaDay1()), 1))).toEqual({
      kind: 'review',
      skill: 'location',
      questions: ['ESP', 'LUX', 'BEL', 'DEU', 'IRL'],
    });
  });

  it('after one review, another review while 3+ items remain due', () => {
    const review = at(1, 'locate', 'review', [
      ['ESP', 0, 0],
      ['LUX', 1, ['BEL']],
      ['BEL', 0, 0],
      ['DEU', 0, 0],
      ['IRL', 0, 0],
    ]);
    // remaining due: FRA, ITA, GBR, PRT, NLD (5 ≥ 3) → another review first
    const r = recommend(ctx(doc(...luciaDay1(), review), 1));
    expect(r.kind).toBe('review');
    if (r.kind === 'review') expect(r.questions).toEqual(['FRA', 'GBR', 'ITA', 'NLD', 'PRT']);
  });

  it('day 1 after two groups → no third group the same day', () => {
    const r = recommend(ctx(doc(...luciaDay1()), 0));
    expect(r.kind).toBe('quick');
  });

  it('after 10 review answers today, review is no longer recommended', () => {
    const reviews = [
      at(1, 'locate', 'review', first(['ESP', 'FRA', 'ITA', 'GBR', 'PRT'])),
      at(1, 'locate', 'review', first(['NLD', 'ESP', 'FRA', 'ITA', 'GBR'])),
    ];
    const d = doc(...luciaDay1(), ...reviews);
    expect(reviewsAnsweredToday(d, D0 + 1)).toBe(10);
    expect(recommend(ctx(d, 1)).kind).not.toBe('review');
  });

  it('§4.3: expert with 7 due flags → review of flag', () => {
    const d = doc(
      at(0, 'locate', 'free', [...first(ALL.slice(0, 9)), [ALL[9]!, 2, 0]]),
      at(0, 'flags', 'free', [
        ...firstDir(ALL.slice(10, 17)),
        [ALL[17]!, 1, ['FRA'], 1],
        [ALL[18]!, 2, ['FRA'], 0],
        [ALL[19]!, 1, ['ITA'], 0],
      ]),
    );
    const r = recommend(ctx(d, 1));
    expect(r.kind).toBe('review');
    if (r.kind === 'review') {
      expect(r.skill).toBe('flag');
      expect(r.questions).toHaveLength(5);
    }
  });

  it('expert without guided path and ≥ 10 known → try an unplayed skill (capitals after flags)', () => {
    const d = doc(
      at(0, 'locate', 'free', first(ALL.slice(0, 10))),
      at(1, 'flags', 'free', firstDir(ALL.slice(0, 10))),
    );
    expect(recommend(ctx(d, 1))).toEqual({ kind: 'try-skill', skill: 'capital' });
    expect(recommend(ctx(doc(at(0, 'locate', 'free', first(ALL.slice(0, 10)))), 1))).toEqual({
      kind: 'try-skill',
      skill: 'flag',
    });
  });

  it('otherwise a quick game in the least played mode (tie order locate, flags, capitals, place)', () => {
    const d = doc(
      at(0, 'locate', 'free', first(ALL.slice(0, 10))),
      at(0, 'flags', 'free', firstDir(ALL.slice(0, 1))),
      at(0, 'capitals', 'free', firstDir(ALL.slice(0, 1))),
      at(0, 'place', 'free', first(ALL.slice(0, 1))),
      at(0, 'place', 'free', first(ALL.slice(1, 2))),
    );
    // day 0: nothing due; all skills played; no guided path → quick: fewest answers (flags 1 = capitals 1 → flags by tie order)
    expect(recommend(ctx(d, 0))).toEqual({ kind: 'quick', mode: 'flags' });
  });

  it('ignores entities outside the pools', () => {
    const d = doc(
      at(0, 'locate', 'free', [
        ['ZZZ', 2, 0],
        ['QQQ', 2, 0],
        ['WWW', 2, 0],
      ]),
    );
    expect(recommend(ctx(d, 1)).kind).toBe('group');
  });

  it('is deterministic for the same context', () => {
    const c = ctx(doc(...luciaDay1()), 1);
    expect(recommend(c)).toEqual(recommend(c));
  });
});

describe('buildReview', () => {
  it('errors first (revealed before later), then most overdue, then promotable early items', () => {
    const d = doc(
      at(0, 'locate', 'free', first(['AUT'])), // box 2, due day 3 → promotable early on day 2
      at(
        1,
        'locate',
        'guided',
        [
          ['POL', 1, ['CZE']],
          ['HUN', 2, 0],
          ['CZE', 0, 0],
        ],
        'group:central',
      ),
    );
    const r = buildReview(ctx(d, 2))!;
    expect(r.skill).toBe('location');
    // warm-up: highest box without error → AUT; then HUN (revealed), POL (later), CZE (due)
    expect(r.questions).toEqual(['AUT', 'HUN', 'POL', 'CZE']);
  });

  it('a known non-error candidate goes last when it is not the warm-up', () => {
    const d = doc(
      at(0, 'locate', 'free', first(['AUT', 'CHE'])),
      at(
        2,
        'locate',
        'guided',
        [
          ['POL', 2, 0],
          ['HUN', 2, 0],
        ],
        'group:central',
      ),
    );
    const r = buildReview(ctx(d, 3))!;
    expect(r.questions).toEqual(['AUT', 'HUN', 'POL', 'CHE']);
  });

  it('no review with fewer than 3 candidates; never fills with new items', () => {
    const d = doc(
      at(
        0,
        'locate',
        'guided',
        [
          ['ESP', 2, 0],
          ['FRA', 2, 0],
        ],
        'group:anchors',
      ),
    );
    expect(buildReview(ctx(d, 1))).toBeNull();
  });

  it('items answered today are not candidates (not due)', () => {
    const d = doc(at(0, 'locate', 'guided', first(['ESP', 'FRA', 'ITA']), 'group:anchors'));
    expect(buildReview(ctx(d, 0))).toBeNull();
  });
});

describe('helpers', () => {
  it('nextGroup is the first group with a new location item', () => {
    expect(nextGroup(ctx(doc(), 0))!.id).toBe('anchors');
    expect(nextGroup(ctx(doc(...luciaDay1()), 1))!.id).toBe('central');
  });

  it('groupsStartedToday counts distinct guided groups of the day', () => {
    const d = doc(...luciaDay1(), luciaDay1()[0]!);
    expect(groupsStartedToday(d, D0)).toBe(2);
    expect(groupsStartedToday(d, D0 + 1)).toBe(0);
  });

  it('groupQuestions is a permutation stable per seed', () => {
    const g = EUROPE_GROUPS.groups[2]!;
    const q = groupQuestions(g, 42);
    expect([...q].sort()).toEqual([...g.countryIds].sort());
    expect(groupQuestions(g, 42)).toEqual(q);
  });
});

describe('review fixes (Task 6)', () => {
  it('I1: early items alone never trigger a review (need ≥ 3 due or errors)', () => {
    const d = doc(
      at(0, 'locate', 'free', first(['AUT', 'CHE'])),
      at(1, 'locate', 'guided', [['POL', 2, 0]], 'group:central'),
    );
    expect(buildReview(ctx(d, 2))).toBeNull();
  });

  it('I2: after a 9/10 welcome test the expert is not sent to beginner groups', () => {
    const welcome = {
      ...at(0, 'locate', 'free', [...first(ALL.slice(0, 9)), [ALL[9]!, 2, 0]]),
      o: 'welcome' as const,
    };
    expect(recommend(ctx(doc(welcome), 0))).toEqual({ kind: 'try-skill', skill: 'flag' });
  });

  it('I2: a welcome test with little knowledge keeps the beginner path', () => {
    const welcome = {
      ...at(0, 'locate', 'free', [
        ...first(ALL.slice(0, 2)),
        ...ALL.slice(2, 10).map((id): AnswerTuple => [id, 2, 0]),
      ]),
      o: 'welcome' as const,
    };
    expect(recommend(ctx(doc(welcome), 0)).kind).toBe('group');
  });

  it('M1: a review never pushes the day beyond 10 recommended answers', () => {
    const d = doc(
      ...luciaDay1(),
      at(1, 'locate', 'review', first(['ESP', 'FRA', 'ITA'])),
      at(1, 'locate', 'review', first(['GBR', 'PRT', 'NLD', 'ESP'])),
    );
    // 7 answered today: room for 3 more
    const r = recommend(ctx(d, 1));
    if (r.kind === 'review') expect(r.questions.length).toBeLessThanOrEqual(3);
  });

  it('M2: due candidates go most overdue first, then lowest box; early items after due', () => {
    const d = doc(
      at(0, 'locate', 'free', first(['AUT'])), // box 2, due day 3
      at(0, 'locate', 'guided', first(['POL', 'CZE']), 'group:central'), // box 1, due day 1
      at(1, 'locate', 'free', first(['CHE'])), // box 2, due day 4
      at(2, 'locate', 'guided', first(['HUN', 'SVK']), 'group:central'), // box 1, due day 3
      at(5, 'locate', 'free', first(['DNK'])), // box 2 day 5 (early on day 7: gap 2)
    );
    // day 7: due AUT(d3,b2) CHE(d4,b2) CZE(d1,b1) POL(d1,b1) HUN(d3,b1) SVK(d3,b1); early DNK
    const r = buildReview(ctx(d, 7))!;
    // first five by priority: CZE, POL (d1), HUN, SVK (d3, b1), AUT (d3, b2)
    // warm-up = highest box without error → AUT; closer: none left with box ≥ 2
    expect(r.questions).toEqual(['AUT', 'CZE', 'POL', 'HUN', 'SVK']);
  });

  it('M2: when the top skill has too few candidates, the next skill is reviewed', () => {
    const d = doc(
      at(
        0,
        'locate',
        'guided',
        [
          ['ESP', 2, 0],
          ['FRA', 2, 0],
        ],
        'group:anchors',
      ),
      at(0, 'flags', 'free', firstDir(['ESP', 'FRA', 'ITA', 'DEU'])),
    );
    // location: 2 errors (priority 6) but < 3 candidates; flags: 4 due (priority 4)
    const r = buildReview(ctx(d, 1))!;
    expect(r.skill).toBe('flag');
  });

  it('M2: known items outside the pools do not count towards try-skill', () => {
    const outside = Array.from({ length: 10 }, (_, n) => `Q${String.fromCharCode(65 + n)}Z`);
    const d = doc(at(0, 'locate', 'free', first(outside)));
    expect(recommend(ctx(d, 1)).kind).toBe('group');
  });

  it('M4: try-skill and quick never pick a skill with an empty pool', () => {
    const noCapitals = { ...pools, capital: [] as readonly string[] };
    const d = doc(
      at(0, 'locate', 'free', first(ALL.slice(0, 10))),
      at(1, 'flags', 'free', firstDir(ALL.slice(0, 10))),
    );
    const c = { ...ctx(d, 1), pools: noCapitals };
    expect(recommend(c)).toEqual({ kind: 'try-skill', skill: 'shape' });
  });
});
