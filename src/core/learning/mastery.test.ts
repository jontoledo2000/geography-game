import { describe, expect, it } from 'vitest';
import { localDay } from './day.ts';
import {
  canPromote,
  deriveItems,
  foldAnswer,
  isDue,
  isRecentError,
  itemKey,
  levelOf,
  MASTERY_RULES,
  needsReview,
  strengthOf,
  type ItemState,
} from './mastery.ts';
import type { AnswerTuple, ProgressDoc, SessionContext, SessionRecord } from './progress.ts';
import type { ModeId } from './skills.ts';

const BASE = Date.UTC(2026, 10, 1, 10); // 10:00 UTC
const D0 = localDay(BASE, 0);
let counter = 0;

/** A session on local day `d` (offset from D0), z = 0 unless given. */
function at(
  d: number,
  m: ModeId,
  x: SessionContext,
  a: readonly AnswerTuple[],
  over: Partial<SessionRecord> = {},
): SessionRecord {
  counter += 1;
  return {
    i: `s${String(counter).padStart(6, '0')}`,
    t: BASE + d * 86_400_000 + counter,
    z: 0,
    m,
    g: 'europe-extended',
    s: '1',
    v: 1,
    x,
    o: 'play',
    a,
    ...over,
  };
}
const doc = (...sessions: SessionRecord[]): ProgressDoc => ({ schema: 2, sessions });
const locate = (d: number, a: readonly AnswerTuple[], x: SessionContext = 'free') =>
  at(d, 'locate', x, a);
const item = (d: ProgressDoc, entity: string, skill: Parameters<typeof itemKey>[1] = 'location') =>
  deriveItems(d).get(itemKey(entity, skill));
const level = (d: ProgressDoc, entity: string, skill: Parameters<typeof itemKey>[1] = 'location') =>
  levelOf(item(d, entity, skill), skill);

describe('strengthOf', () => {
  it('weak for guided Locate, strong for other Locate and Place, medium for choices', () => {
    expect(strengthOf('locate', 'guided')).toBe('weak');
    expect(strengthOf('locate', 'free')).toBe('strong');
    expect(strengthOf('locate', 'review')).toBe('strong');
    expect(strengthOf('locate', 'daily')).toBe('strong');
    expect(strengthOf('place', 'free')).toBe('strong');
    expect(strengthOf('flags', 'review')).toBe('medium');
    expect(strengthOf('capitals', 'free')).toBe('medium');
  });
});

describe('new items', () => {
  it('strong first → known (box 2); medium or weak first → learning (box 1)', () => {
    expect(level(doc(locate(0, [['ESP', 0, 0]])), 'ESP')).toBe('known');
    expect(item(doc(locate(0, [['ESP', 0, 0]])), 'ESP')!.box).toBe(2);
    expect(level(doc(at(0, 'flags', 'free', [['ESP', 0, 0, 0]])), 'ESP', 'flag')).toBe('learning');
    expect(level(doc(locate(0, [['ESP', 0, 0]], 'guided')), 'ESP')).toBe('learning');
  });

  it('a lapse on a new item → learning, recent error, due tomorrow', () => {
    const it0 = item(doc(locate(0, [['ESP', 2, ['FRA']]])), 'ESP')!;
    expect(it0.box).toBe(1);
    expect(isRecentError(it0)).toBe(true);
    expect(it0.dueDay).toBe(D0 + 1);
    expect(it0.toCheck).toBe(false);
  });

  it('unanswered entity → new', () => {
    expect(level(doc(), 'ESP')).toBe('new');
  });
});

describe('trajectories (§6.4)', () => {
  it('beginner fastest path: day 1 guided, 2, 4, 8 → mastered on day 8', () => {
    const s1 = locate(1, [['ESP', 0, 0]], 'guided');
    const s2 = locate(2, [['ESP', 0, 0]]);
    const s4 = locate(4, [['ESP', 0, 0]]);
    const s8 = locate(8, [['ESP', 0, 0]]);
    expect(level(doc(s1), 'ESP')).toBe('learning');
    expect(level(doc(s1, s2), 'ESP')).toBe('known');
    expect(item(doc(s1, s2, s4), 'ESP')!.box).toBe(3);
    expect(level(doc(s1, s2, s4, s8), 'ESP')).toBe('mastered');
  });

  it('expert fastest path: day 0 strong, 2, 6 → mastered on day 6', () => {
    const ss = [0, 2, 6].map((d) => locate(d, [['ESP', 0, 0]]));
    expect(level(doc(ss[0]!), 'ESP')).toBe('known');
    expect(item(doc(ss[0]!, ss[1]!), 'ESP')!.box).toBe(3);
    expect(level(doc(...ss), 'ESP')).toBe('mastered');
  });

  it('recommended path: due dates follow the intervals', () => {
    const s0 = locate(0, [['ESP', 0, 0]]);
    expect(item(doc(s0), 'ESP')!.dueDay).toBe(D0 + 3);
    const s3 = locate(3, [['ESP', 0, 0]]);
    expect(item(doc(s0, s3), 'ESP')!.dueDay).toBe(D0 + 10);
  });

  it('a correct answer before the minimum gap does not promote', () => {
    const d = doc(locate(0, [['ESP', 0, 0]]), locate(1, [['ESP', 0, 0]]));
    expect(item(d, 'ESP')!.box).toBe(2);
    expect(item(d, 'ESP')!.dueDay).toBe(D0 + 3);
  });

  it('weak evidence never promotes an existing item', () => {
    const d = doc(locate(0, [['ESP', 0, 0]], 'guided'), locate(3, [['ESP', 0, 0]], 'guided'));
    expect(item(d, 'ESP')!.box).toBe(1);
  });

  it('box 5 interval doubles up to 120 days', () => {
    const days = [0, 2, 6, 14, 22, 30, 38];
    const ss = days.map((d) => locate(d, [['ESP', 0, 0]]));
    const intervals = days.map((_, n) => item(doc(...ss.slice(0, n + 1)), 'ESP')!.intervalDays);
    expect(intervals).toEqual([3, 7, 16, 35, 70, 120, 120]);
    expect(item(doc(...ss), 'ESP')!.box).toBe(5);
  });
});

describe('first answer of the local day (§6.3)', () => {
  it('only the first answer of the day counts', () => {
    const s0 = locate(0, [['ESP', 0, 0]]);
    const promoted = doc(s0, locate(2, [['ESP', 0, 0]]), locate(2, [['ESP', 2, ['FRA']]]));
    expect(item(promoted, 'ESP')!.box).toBe(3);
    expect(item(promoted, 'ESP')!.toCheck).toBe(false);
    expect(item(promoted, 'ESP')!.answers).toBe(3);
    expect(item(promoted, 'ESP')!.counted).toBe(2);

    const lapsed = doc(s0, locate(2, [['ESP', 2, ['FRA']]]), locate(2, [['ESP', 0, 0]]));
    expect(item(lapsed, 'ESP')!.box).toBe(2);
    expect(item(lapsed, 'ESP')!.toCheck).toBe(true);
  });

  it('the same entity twice in one session counts once', () => {
    const d = doc(
      locate(0, [['ESP', 0, 0]]),
      locate(2, [
        ['ESP', 0, 0],
        ['ESP', 2, 0],
      ]),
    );
    expect(item(d, 'ESP')!.box).toBe(3);
  });

  it('a DST change does not create two counted answers on one local day', () => {
    // 2026-10-25, Madrid: 01:30 local at z = -120 and 10:00 local at z = -60 (same local day)
    const first = at(0, 'locate', 'free', [['ESP', 0, 0]], {
      t: Date.UTC(2026, 9, 23, 10),
      z: -120,
    });
    const a = at(0, 'locate', 'free', [['ESP', 0, 0]], {
      t: Date.UTC(2026, 9, 24, 23, 30),
      z: -120,
    });
    const b = at(0, 'locate', 'free', [['ESP', 2, ['FRA']]], {
      t: Date.UTC(2026, 9, 25, 9),
      z: -60,
    });
    const it0 = deriveItems(doc(first, a, b)).get(itemKey('ESP', 'location'))!;
    expect(it0.counted).toBe(2);
    expect(it0.toCheck).toBe(false);
  });
});

describe('§4.2 example', () => {
  it('ESP, BEL, DEU, IRL → known; LUX stays learning', () => {
    const anchors = locate(
      1,
      [
        ['ESP', 0, 0],
        ['FRA', 0, 0],
        ['ITA', 0, 0],
        ['DEU', 1, ['POL']],
        ['GBR', 0, 0],
      ],
      'guided',
    );
    const atlantic = locate(
      1,
      [
        ['PRT', 0, 0],
        ['IRL', 1, ['GBR']],
        ['BEL', 1, ['NLD']],
        ['NLD', 0, 0],
        ['LUX', 2, ['BEL', 'NLD']],
      ],
      'guided',
    );
    const review = locate(
      2,
      [
        ['ESP', 0, 0],
        ['LUX', 1, ['BEL']],
        ['BEL', 0, 0],
        ['DEU', 0, 0],
        ['IRL', 0, 0],
      ],
      'review',
    );
    const d = doc(anchors, atlantic, review);
    for (const id of ['ESP', 'BEL', 'DEU', 'IRL']) expect(level(d, id)).toBe('known');
    expect(level(d, 'LUX')).toBe('learning');
    expect(item(d, 'LUX')!.dueDay).toBe(D0 + 3);
    expect(level(d, 'FRA')).toBe('learning');
  });
});

describe('occasional and repeated lapses (§6.5)', () => {
  const mastered = [0, 2, 6].map((d) => locate(d, [['ESP', 0, 0]]));

  it('mastered, one slip → still mastered and needs review; next day first → clean', () => {
    const slip = locate(7, [['ESP', 2, ['PRT']]]);
    const d1 = doc(...mastered, slip);
    expect(level(d1, 'ESP')).toBe('mastered');
    expect(needsReview(item(d1, 'ESP')!, D0 + 7)).toBe(true);
    const d2 = doc(...mastered, slip, locate(8, [['ESP', 0, 0]]));
    expect(level(d2, 'ESP')).toBe('mastered');
    expect(item(d2, 'ESP')!.toCheck).toBe(false);
    expect(item(d2, 'ESP')!.box).toBe(4);
    expect(needsReview(item(d2, 'ESP')!, D0 + 8)).toBe(false);
  });

  it('mastered, two consecutive lapses → known (box 2) still to check', () => {
    const d = doc(...mastered, locate(7, [['ESP', 1, ['PRT']]]), locate(8, [['ESP', 2, ['PRT']]]));
    expect(item(d, 'ESP')!.box).toBe(2);
    expect(item(d, 'ESP')!.toCheck).toBe(true);
    expect(level(d, 'ESP')).toBe('known');
  });

  it('known (box 2), two consecutive lapses → learning without the mark', () => {
    const d = doc(
      locate(0, [['ESP', 0, 0]]),
      locate(1, [['ESP', 2, ['PRT']]]),
      locate(2, [['ESP', 2, ['PRT']]]),
    );
    expect(level(d, 'ESP')).toBe('learning');
    expect(item(d, 'ESP')!.toCheck).toBe(false);
  });

  it('lapse, first, lapse → the second lapse is occasional', () => {
    const d = doc(
      locate(0, [['ESP', 0, 0]]),
      locate(1, [['ESP', 2, ['PRT']]]),
      locate(2, [['ESP', 0, 0]]),
      locate(3, [['ESP', 2, ['PRT']]]),
    );
    expect(item(d, 'ESP')!.box).toBe(2);
    expect(item(d, 'ESP')!.toCheck).toBe(true);
  });

  it('a later-attempt answer counts as a lapse (PD4)', () => {
    const d = doc(locate(0, [['ESP', 0, 0]]), locate(3, [['ESP', 1, ['PRT']]]));
    expect(item(d, 'ESP')!.box).toBe(2);
    expect(item(d, 'ESP')!.toCheck).toBe(true);
  });

  it('clearing the mark keeps the box and resumes the interval', () => {
    const d = doc(
      locate(0, [['ESP', 0, 0]]),
      locate(1, [['ESP', 2, 0]]),
      locate(2, [['ESP', 0, 0]]),
    );
    expect(item(d, 'ESP')!.box).toBe(2);
    expect(item(d, 'ESP')!.dueDay).toBe(D0 + 5);
  });
});

describe('variety for mastered', () => {
  const flags = (d: number, dir: 0 | 1) => at(d, 'flags', 'free', [['ESP', 0, 0, dir]]);

  it('flags need both directions for mastered', () => {
    const oneWay = doc(flags(0, 0), flags(1, 0), flags(3, 0), flags(7, 0));
    expect(item(oneWay, 'ESP', 'flag')!.box).toBe(4);
    expect(level(oneWay, 'ESP', 'flag')).toBe('known');
    const both = doc(flags(0, 0), flags(1, 0), flags(3, 0), flags(7, 0), flags(8, 1));
    expect(level(both, 'ESP', 'flag')).toBe('mastered');
  });

  it('location needs a strong first for mastered', () => {
    const it4: ItemState = {
      box: 4,
      lastPromotionDay: 0,
      dueDay: 16,
      intervalDays: 16,
      lastCountedOutcome: 0,
      toCheck: false,
      strongFirst: false,
      firstInDirection: [false, false],
      answers: 4,
      counted: 4,
    };
    expect(levelOf(it4, 'location')).toBe('known');
    expect(levelOf({ ...it4, strongFirst: true }, 'location')).toBe('mastered');
    expect(levelOf(it4, 'shape')).toBe('mastered');
  });
});

describe('time and rules', () => {
  it('time alone never lowers the level, only needsReview', () => {
    const it0 = item(doc(locate(0, [['ESP', 0, 0]])), 'ESP')!;
    expect(levelOf(it0, 'location')).toBe('known');
    expect(needsReview(it0, D0 + 3)).toBe(false);
    expect(needsReview(it0, D0 + 5)).toBe(true);
    expect(isDue(it0, D0 + 2)).toBe(false);
    expect(isDue(it0, D0 + 3)).toBe(true);
  });

  it('canPromote uses the minimum gap of the next box', () => {
    const it0 = item(doc(locate(0, [['ESP', 0, 0]])), 'ESP')!;
    expect(canPromote(it0, D0 + 1)).toBe(false);
    expect(canPromote(it0, D0 + 2)).toBe(true);
  });

  it('changing MASTERY_RULES changes derivation without touching the document', () => {
    const d = doc(...[0, 1, 2].map((n) => locate(n, [['ESP', 0, 0]])));
    expect(levelOf(deriveItems(d).get(itemKey('ESP', 'location')), 'location')).toBe('known');
    const fast = { ...MASTERY_RULES, minGapDays: [0, 1, 1, 1, 1] };
    expect(levelOf(deriveItems(d, fast).get(itemKey('ESP', 'location')), 'location')).toBe(
      'mastered',
    );
  });

  it('sessions saved out of time order derive deterministically', () => {
    const ss = [0, 2, 3, 6, 7].map((n, k) => locate(n, [['ESP', k === 3 ? 2 : 0, 0]]));
    const reversed = [...ss].reverse();
    expect(deriveItems(doc(...reversed))).toEqual(deriveItems(doc(...ss)));
  });

  it('a clock set back never promotes on a negative gap', () => {
    const d = doc(locate(5, [['ESP', 0, 0]]), locate(2, [['ESP', 0, 0]]));
    // sorted by t: day 2 first (box 2), then day 5 (gap 3 ≥ 2 → box 3): deterministic, no throw
    expect(item(d, 'ESP')!.box).toBe(3);
    const it0 = item(doc(locate(0, [['ESP', 0, 0]])), 'ESP')!;
    const back = foldAnswer(
      it0,
      { day: D0 - 3, outcome: 0, strength: 'strong' },
      true,
      MASTERY_RULES,
    );
    expect(back.box).toBe(2);
  });

  it('unknown entity ids are derived but harmless', () => {
    const d = doc(
      locate(0, [
        ['ZZZ', 0, 0],
        ['city:Q90', 1, ['city:Q64']],
      ]),
    );
    expect(() => deriveItems(d)).not.toThrow();
    expect(level(d, 'ZZZ')).toBe('known');
  });

  it('a non-counted answer adds to statistics but not to variety', () => {
    const d = doc(
      at(0, 'capitals', 'free', [['ESP', 0, 0, 0]]),
      at(0, 'capitals', 'free', [['ESP', 0, 0, 1]]),
    );
    expect(item(d, 'ESP', 'capital')!.firstInDirection).toEqual([true, false]);
    expect(item(d, 'ESP', 'capital')!.answers).toBe(2);
  });
});

describe('review fixes (Task 4)', () => {
  const flags = (d: number, dir: 0 | 1) => at(d, 'flags', 'free', [['ESP', 0, 0, dir]]);
  const mastered = () => [0, 2, 6].map((d) => locate(d, [['ESP', 0, 0]]));

  it('M1: a non-counted answer never changes the level (variety comes from counted answers)', () => {
    const sameDay = doc(flags(0, 0), flags(1, 0), flags(3, 0), flags(7, 0), flags(7, 1));
    expect(level(sameDay, 'ESP', 'flag')).toBe('known');
    const nextDay = doc(flags(0, 0), flags(1, 0), flags(3, 0), flags(7, 0), flags(8, 1));
    expect(level(nextDay, 'ESP', 'flag')).toBe('mastered');
  });

  it('M2: weak evidence does not clear "por comprobar"', () => {
    const d = doc(...mastered(), locate(7, [['ESP', 2, 0]]), locate(8, [['ESP', 0, 0]], 'guided'));
    expect(item(d, 'ESP')!.toCheck).toBe(true);
  });

  it('M3: lapses set due dates and intervals', () => {
    const occasional = doc(...mastered(), locate(7, [['ESP', 2, 0]]));
    expect(item(occasional, 'ESP')!.dueDay).toBe(D0 + 8);
    expect(item(occasional, 'ESP')!.intervalDays).toBe(16);
    const repeated = doc(...mastered(), locate(7, [['ESP', 2, 0]]), locate(9, [['ESP', 2, 0]]));
    expect(item(repeated, 'ESP')!.dueDay).toBe(D0 + 10);
    expect(item(repeated, 'ESP')!.intervalDays).toBe(3);
    const fromBox3 = doc(
      ...[0, 2].map((n) => locate(n, [['ESP', 0, 0]])),
      locate(3, [['ESP', 2, 0]]),
      locate(4, [['ESP', 2, 0]]),
    );
    expect(item(fromBox3, 'ESP')!.box).toBe(1);
    expect(item(fromBox3, 'ESP')!.toCheck).toBe(false);
  });

  it('M3: a box-5 slip then a clean check resumes its long interval', () => {
    const ss = [0, 2, 6, 14, 22, 30].map((n) => locate(n, [['ESP', 0, 0]]));
    const d = doc(...ss, locate(31, [['ESP', 2, 0]]), locate(32, [['ESP', 0, 0]]));
    expect(item(d, 'ESP')!.box).toBe(5);
    expect(item(d, 'ESP')!.dueDay).toBe(D0 + 32 + 120);
  });

  it('M4: equal timestamps are ordered by id, whatever the input order', () => {
    const t = BASE + 2 * 86_400_000;
    const s0 = locate(0, [['ESP', 0, 0]]);
    const a = at(2, 'locate', 'free', [['ESP', 0, 0]], { i: 'aaaaaa', t });
    const b = at(2, 'locate', 'free', [['ESP', 2, 0]], { i: 'bbbbbb', t });
    expect(deriveItems(doc(s0, b, a))).toEqual(deriveItems(doc(s0, a, b)));
    expect(item(doc(s0, b, a), 'ESP')!.box).toBe(3);
  });

  it('M5: needsReview starts after more than half the interval', () => {
    const it0 = item(doc(locate(0, [['ESP', 0, 0]])), 'ESP')!;
    expect(needsReview(it0, D0 + 4)).toBe(false);
    expect(needsReview(it0, D0 + 5)).toBe(true);
  });
});

describe('future dates and wrong clocks (publication fixes)', () => {
  const items = (d: ProgressDoc, today: number) => deriveItems(d, MASTERY_RULES, today);
  const esp = (d: ProgressDoc, today: number) => items(d, today).get(itemKey('ESP', 'location'))!;
  const future = () => locate(200, [['ESP', 0, 0]]);

  it('a future-dated session does not keep a real item out of its reviews', () => {
    const d = doc(locate(0, [['ESP', 0, 0]]), future()); // box 2, due on day 3
    expect(isDue(esp(d, D0 + 3), D0 + 3)).toBe(true);
    expect(esp(d, D0 + 3).dueDay).toBe(D0 + 3);
  });

  it('a real lapse is still to check the next day despite a future-dated session', () => {
    const d = doc(locate(0, [['ESP', 0, 0]]), locate(3, [['ESP', 2, 0]]), future());
    const next = esp(d, D0 + 4);
    expect(next.toCheck).toBe(true);
    expect(next.lastCountedOutcome).toBe(2);
    expect(next.dueDay).toBe(D0 + 4);
  });

  it('without new answers or arriving dates, the state does not drift overnight', () => {
    const d = doc(locate(0, [['ESP', 0, 0]]), locate(1, [['FRA', 1, 0]]), future());
    expect(items(d, D0 + 5)).toEqual(items(d, D0 + 6));
  });

  it('a future-dated session counts on its real day once it arrives (recovery)', () => {
    const d = doc(locate(0, [['ESP', 0, 0]]), future());
    expect(items(d, D0 + 200)).toEqual(deriveItems(d));
    expect(esp(d, D0 + 199).counted).toBe(1);
    expect(esp(d, D0 + 200).counted).toBe(2);
  });

  it('stored answers are never changed by derivation', () => {
    const d = doc(locate(0, [['ESP', 0, 0]]), future());
    const snapshot = JSON.stringify(d);
    items(d, D0 + 3);
    expect(JSON.stringify(d)).toBe(snapshot);
  });

  it('without today (raw history) the future session would freeze the item: the reason for the policy', () => {
    const d = doc(locate(0, [['ESP', 0, 0]]), future());
    expect(deriveItems(d).get(itemKey('ESP', 'location'))!.dueDay).toBeGreaterThan(D0 + 200);
  });

  it('a westbound trip (later session, earlier local day) never promotes on a negative gap', () => {
    // Madrid 00:30 local on Nov 3, then Hawaii one hour later in UTC: 14:30 local on Nov 2
    const madrid = at(0, 'locate', 'free', [['ESP', 0, 0]], {
      t: Date.UTC(2026, 10, 2, 23, 30),
      z: -60,
    });
    const hawaii = at(0, 'locate', 'free', [['ESP', 0, 0]], {
      t: Date.UTC(2026, 10, 3, 0, 30),
      z: 600,
    });
    expect(localDay(hawaii.t, hawaii.z)).toBe(localDay(madrid.t, madrid.z) - 1);
    const r = deriveItems(doc(madrid, hawaii)).get(itemKey('ESP', 'location'))!;
    expect(r.counted).toBe(2);
    expect(r.box).toBe(2);
    expect(r.lastPromotionDay).toBe(localDay(madrid.t, madrid.z));
  });
});
