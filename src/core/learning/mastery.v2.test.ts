import { describe, expect, it } from 'vitest';
import { sessionEvidence } from './evidence.ts';
import type { Format } from './formats.ts';
import {
  deriveItems,
  isRecentError,
  itemKey,
  levelOf,
  MASTERY_RULES,
  strengthOf,
  type ItemState,
} from './mastery.ts';
import type { AnySession, LessonSession, Outcome, ProgressDoc, SessionRecord } from './progress.ts';
import type { ModeId } from './skills.ts';

/**
 * Counting policy v2 (design S6 Rutas §4.2, approved P1): per item and local day, the first
 * independent answer counts; a right answer never counts after a failure of that item on the same
 * day, assisted or not; assisted answers never count nor spend the day.
 */
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1, 9);
const Z = -60;
let counter = 0;
const id = () => `s${(counter++).toString(36).padStart(7, '0')}`;

type L = readonly [entity: string, outcome: Outcome, format: Format, retry?: 0 | 1];

/** A lesson session on day `day` (1-based); `minute` orders sessions within the day. */
function lesson(day: number, answers: readonly L[], minute = 0): LessonSession {
  return {
    i: id(),
    t: T0 + (day - 1) * DAY + minute * 60_000,
    z: Z,
    m: 'mixed',
    g: 'europe-extended',
    s: '1',
    v: 1,
    x: 'lesson',
    o: 'path',
    n: 'eu.anchors.1',
    q: Math.max(1, answers.filter((a) => !a[3]).length),
    a: answers.map(([e, o, f, r]) => [e, o, o === 0 ? 0 : ['FRA'], f, r ?? 0] as const),
  };
}

function free(day: number, mode: ModeId, outcomes: readonly Outcome[], minute = 0): SessionRecord {
  const direction = mode === 'flags' || mode === 'capitals';
  return {
    i: id(),
    t: T0 + (day - 1) * DAY + minute * 60_000,
    z: Z,
    m: mode,
    g: 'europe-extended',
    s: '1',
    v: 1,
    x: 'free',
    o: 'play',
    a: outcomes.map((o) =>
      direction ? (['ESP', o, 0, 0] as const) : (['ESP', o, 0] as const),
    ) as SessionRecord['a'],
  };
}

const doc = (...sessions: AnySession[]): ProgressDoc => ({ schema: 2, sessions });
const item = (d: ProgressDoc, skill: 'location' | 'flag' | 'capital' | 'shape' = 'location') =>
  deriveItems(d).get(itemKey('ESP', skill))!;
const day0 = Math.floor((T0 - Z * 60_000) / DAY) - 1;
/** Due day relative to the fixture's day numbering. */
const due = (it: ItemState) => it.dueDay - day0;

/** ESP location in box 2, promoted on day 1, due on day 4. */
const known = free(1, 'locate', [0]);
/** … then a lapse on day 4: box 2, to check, due on day 5. */
const lapsed = [known, free(4, 'locate', [2])];

describe('counting policy v2: edge cases of design §4.4', () => {
  it('rules are version 2', () => {
    expect(MASTERY_RULES.version).toBe(2);
  });

  it('E1 new: assisted right then independent right → box 1, no recent error', () => {
    const it = item(
      doc(
        lesson(1, [
          ['ESP', 0, 'th'],
          ['ESP', 0, 'tf'],
        ]),
      ),
    );
    expect([it.box, due(it), isRecentError(it), it.counted]).toEqual([1, 2, false, 2]);
  });

  it('E2 new: assisted wrong, retry right, independent right → box 1, recent error kept', () => {
    const it = item(
      doc(
        lesson(1, [
          ['ESP', 2, 'th'],
          ['ESP', 0, 'th', 1],
          ['ESP', 0, 'tf'],
        ]),
      ),
    );
    expect([it.box, isRecentError(it), it.counted]).toEqual([1, true, 1]);
  });

  it('E3 known and due: assisted wrong then independent right → no promotion, no lapse', () => {
    const it = item(
      doc(
        known,
        lesson(4, [
          ['ESP', 2, 'th'],
          ['ESP', 0, 'tf'],
        ]),
      ),
    );
    expect([it.box, it.toCheck, due(it), isRecentError(it)]).toEqual([2, false, 4, false]);
  });

  it('E3b … and an independent failure after the assisted one still counts as a lapse', () => {
    const it = item(
      doc(
        known,
        lesson(4, [
          ['ESP', 2, 'th'],
          ['ESP', 2, 'tf'],
        ]),
      ),
    );
    expect([it.box, it.toCheck, due(it)]).toEqual([2, true, 5]);
  });

  it('E4 known and due: independent right then wrong → promoted once, the lapse is ignored', () => {
    const it = item(
      doc(
        known,
        lesson(4, [
          ['ESP', 0, 'tf'],
          ['ESP', 2, 'tf'],
        ]),
      ),
    );
    expect([it.box, it.toCheck, due(it)]).toEqual([3, false, 11]);
  });

  it('E5 known: independent wrong, retry right, three more right → to check only', () => {
    const it = item(
      doc(
        known,
        lesson(4, [
          ['ESP', 2, 'tf'],
          ['ESP', 0, 'tf', 1],
          ['ESP', 0, 'tf'],
          ['ESP', 0, 'mn'],
          ['ESP', 0, 'tf'],
        ]),
      ),
    );
    expect([it.box, it.toCheck, due(it), isRecentError(it)]).toEqual([2, true, 5, true]);
  });

  it('E6 first answer ever, strong and right (expert, Arcade) → box 2', () => {
    expect(item(doc(known)).box).toBe(2);
    expect(item(doc(lesson(1, [['ESP', 0, 'tf']]))).box).toBe(2);
  });

  it('E7 first answer ever, medium and right → box 1', () => {
    expect(item(doc(lesson(1, [['ESP', 0, 'fc']])), 'flag').box).toBe(1);
    expect(item(doc(free(1, 'flags', [0])), 'flag').box).toBe(1);
  });

  it('E8 to check: assisted right then independent right → mark cleared', () => {
    const it = item(
      doc(
        ...lapsed,
        lesson(5, [
          ['ESP', 0, 'th'],
          ['ESP', 0, 'tf'],
        ]),
      ),
    );
    expect([it.box, it.toCheck, due(it), isRecentError(it)]).toEqual([2, false, 8, false]);
  });

  it('E9 to check: an assisted right answer alone clears nothing', () => {
    const it = item(doc(...lapsed, lesson(5, [['ESP', 0, 'th']])));
    expect([it.box, it.toCheck, isRecentError(it)]).toEqual([2, true, true]);
  });

  it('E10 retries alone never change the item', () => {
    const before = item(doc(known));
    const it = item(
      doc(
        known,
        lesson(4, [
          ['ESP', 0, 'tf', 1],
          ['ESP', 0, 'tf', 1],
        ]),
      ),
    );
    expect({ ...it, answers: 0 }).toEqual({ ...before, answers: 0 });
    expect(it.answers).toBe(3);
  });

  it('E11 known: assisted right then independent wrong → the lapse is recorded', () => {
    const it = item(
      doc(
        known,
        lesson(4, [
          ['ESP', 0, 'th'],
          ['ESP', 2, 'tf'],
        ]),
      ),
    );
    expect([it.box, it.toCheck, due(it)]).toEqual([2, true, 5]);
  });

  it('E12 known, minimum gap not met: five independent right answers → unchanged', () => {
    const five: L[] = Array.from({ length: 5 }, () => ['ESP', 0, 'tf'] as const);
    const it = item(doc(known, lesson(2, five)));
    expect([it.box, due(it)]).toEqual([2, 4]);
  });

  it('E13 new: fails in a free game, restarts and gets it right three times → box 1, error', () => {
    const it = item(
      doc(free(1, 'locate', [2]), free(1, 'locate', [0], 1), free(1, 'locate', [0], 2)),
    );
    expect([it.box, isRecentError(it)]).toEqual([1, true]);
  });

  it('E14 new: right at a later attempt, then right → box 1, error', () => {
    const it = item(doc(free(1, 'locate', [1]), free(1, 'locate', [0], 1)));
    expect([it.box, isRecentError(it)]).toEqual([1, true]);
  });
});

describe('counting policy v2: formats and contexts', () => {
  it('a retry is assisted whatever its format', () => {
    const [first, again] = sessionEvidence(
      lesson(1, [
        ['ESP', 2, 'tf'],
        ['ESP', 0, 'tf', 1],
      ]),
    );
    expect([first!.assisted, first!.strength]).toEqual([false, 'strong']);
    expect([again!.assisted, again!.strength]).toEqual([true, 'weak']);
  });

  it('"pl" inside a lesson is medium (box 1); Place in a free game stays strong (box 2)', () => {
    expect(item(doc(lesson(1, [['ESP', 0, 'pl']])), 'shape').box).toBe(1);
    expect(item(doc(free(1, 'place', [0])), 'shape').box).toBe(2);
  });

  it('flag → map and capital → map feed flag and capital only, never location', () => {
    const items = deriveItems(
      doc(
        lesson(1, [
          ['ESP', 0, 'fm'],
          ['ESP', 0, 'km'],
        ]),
      ),
    );
    expect([...items.keys()].sort()).toEqual(['ESP|capital', 'ESP|flag']);
  });

  it('matching is assisted: it creates the item in box 1 and never promotes', () => {
    const d = doc(lesson(1, [['ESP', 0, 'fc']]), lesson(3, [['ESP', 0, 'mf']]));
    expect(item(d, 'flag').box).toBe(1);
    expect(item(doc(lesson(1, [['ESP', 0, 'mf']])), 'flag').box).toBe(1);
  });

  it('the practice context is as strong as a free game', () => {
    expect(strengthOf('locate', 'practice')).toBe('strong');
    expect(strengthOf('flags', 'practice')).toBe('medium');
    expect(strengthOf('locate', 'guided')).toBe('weak');
  });

  it('classic guided Locate is assisted; the other classic sessions are independent', () => {
    const guided = { ...free(1, 'locate', [0]), x: 'guided' as const };
    expect(sessionEvidence(guided)[0]!.assisted).toBe(true);
    expect(sessionEvidence(free(1, 'locate', [0]))[0]!.assisted).toBe(false);
    expect(sessionEvidence(free(1, 'flags', [0]))[0]).toMatchObject({
      skill: 'flag',
      direction: 0,
      strength: 'medium',
      assisted: false,
    });
  });

  it('flags need a counted first-try answer in both directions to be mastered', () => {
    const fc = (d: number): LessonSession => lesson(d, [['ESP', 0, 'fc']]);
    const oneWay = doc(fc(1), fc(2), fc(4), fc(8));
    expect(levelOf(item(oneWay, 'flag'), 'flag')).toBe('known');
    const both = doc(fc(1), lesson(2, [['ESP', 0, 'cf']]), fc(4), fc(8));
    expect(levelOf(item(both, 'flag'), 'flag')).toBe('mastered');
  });

  it('review A-1: an assisted first answer never supplies a direction for mastered', () => {
    const cf = (d: number): LessonSession => lesson(d, [['ESP', 0, 'cf']]);
    for (const helped of ['fc2', 'mf'] as const) {
      const it = item(doc(lesson(1, [['ESP', 0, helped]]), cf(2), cf(4), cf(8)), 'flag');
      expect(it.box).toBe(4);
      expect(it.firstInDirection).toEqual([false, true]);
      expect(levelOf(it, 'flag')).toBe('known');
    }
    const capital = item(
      doc(lesson(1, [['ESP', 0, 'ck2']]), ...[2, 4, 8].map((d) => lesson(d, [['ESP', 0, 'kc']]))),
      'capital',
    );
    expect(levelOf(capital, 'capital')).toBe('known');
  });

  it('review A-1: a retry as the first answer supplies neither direction nor a strong first', () => {
    const it = item(doc(lesson(1, [['ESP', 0, 'tf', 1]])));
    expect([it.box, it.strongFirst]).toEqual([1, false]);
  });
});

describe('counting policy v2: sessions and days', () => {
  it('the same lesson done twice on one day counts once', () => {
    const once: L[] = [
      ['ESP', 0, 'th'],
      ['ESP', 0, 'tf'],
    ];
    const it = item(doc(lesson(1, once), lesson(1, once, 30)));
    expect([it.box, it.counted, it.answers]).toEqual([1, 2, 4]);
  });

  it('a lesson that crosses midnight belongs to the day it started', () => {
    // 23:55 local time on day 1; the answers are given after midnight.
    const late = { ...lesson(1, [['ESP', 0, 'tf']]), t: T0 + 13 * 3_600_000 + 55 * 60_000 };
    const it = item(doc(late));
    expect(it.lastPromotionDay - day0).toBe(1);
  });

  it('an assisted answer in an earlier session of the day does not spend the day', () => {
    const it = item(doc(known, lesson(4, [['ESP', 0, 'th']]), free(4, 'locate', [0], 10)));
    expect(it.box).toBe(3);
  });

  it('a failure in an earlier session of the day blocks a later right answer', () => {
    const it = item(doc(known, lesson(4, [['ESP', 2, 'th']]), free(4, 'locate', [0], 10)));
    expect([it.box, it.toCheck]).toEqual([2, false]);
  });
});

describe('counting policy v2: properties on random histories', () => {
  const FORMATS: readonly Format[] = ['th', 'tf', 'mn', 'mn2'];
  function lcg(seed: number) {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 2 ** 32;
    };
  }
  function history(seed: number): LessonSession[] {
    const rnd = lcg(seed);
    const int = (n: number) => Math.floor(rnd() * n);
    const out: LessonSession[] = [];
    let day = 1;
    for (let d = 0; d < 1 + int(12); d++) {
      const answers: L[] = Array.from({ length: 1 + int(5) }, () => [
        'ESP',
        ([0, 0, 0, 2] as const)[int(4)]!,
        FORMATS[int(4)]!,
        int(6) === 0 ? 1 : 0,
      ]);
      out.push(lesson(day, answers));
      day += 1 + int(6);
    }
    return out;
  }
  const independent = (a: LessonSession['a'][number]) =>
    a[4] === 0 && (a[3] === 'tf' || a[3] === 'mn');

  it('I1/I2: at most one promotion per day, and never after a failure of that day', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const sessions = history(seed);
      let box = 0;
      sessions.forEach((s, n) => {
        const next = item(doc(...sessions.slice(0, n + 1))).box;
        if (box > 0 && next > box) {
          expect(next - box).toBe(1);
          const firstFail = s.a.findIndex((a) => a[1] !== 0);
          const firstRight = s.a.findIndex((a) => a[1] === 0 && independent(a));
          expect(firstFail === -1 || firstRight < firstFail).toBe(true);
          expect(firstRight).toBeGreaterThanOrEqual(0);
        }
        box = next;
      });
    }
  });

  it('I3: right answers added after the counted one never raise the box', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const sessions = history(seed);
      const last = sessions.at(-1)!;
      if (!last.a.some(independent)) continue;
      const lastDay = Math.floor((last.t - T0) / DAY) + 1;
      const extra = lesson(
        lastDay,
        [
          ['ESP', 0, 'tf'],
          ['ESP', 0, 'mn'],
          ['ESP', 0, 'tf', 1],
        ],
        60,
      );
      expect(item(doc(...sessions, extra)).box).toBe(item(doc(...sessions)).box);
    }
  });

  it('assisted answers and retries alone never raise an existing item', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const rnd = lcg(seed);
      const days = Array.from({ length: 6 }, (_, n) => 4 + n * 9);
      const helped = days.map((d) =>
        lesson(d, [
          ['ESP', 0, rnd() < 0.5 ? 'th' : 'mn2'],
          ['ESP', 0, 'tf', 1],
        ]),
      );
      expect(item(doc(known, ...helped)).box).toBe(2);
    }
  });
});
