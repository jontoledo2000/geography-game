import { localDay } from './day.ts';
import { sessionEvidence, strengthOf } from './evidence.ts';
import type { Strength } from './formats.ts';
import type { AnySession, Outcome, ProgressDoc } from './progress.ts';
import type { Skill } from './skills.ts';

/**
 * Mastery per (entity, skill), derived from the answer log (spec S6 Atlas §6). Per item and local
 * day at most one answer changes its state — the first independent one (design S6 Rutas §4.2):
 * - assisted answers (help, or a repeat after seeing the answer) never count nor spend the day;
 * - a right answer does not count after a failure of that item on the same day, assisted or not;
 * - every answer is still counted in the statistics.
 */

export interface MasteryRules {
  readonly version: number;
  /** Days until the next recommended check, per box (index = box − 1). */
  readonly intervalsDays: readonly number[];
  /** Minimum days since the last promotion to enter each box (index = box − 1). */
  readonly minGapDays: readonly number[];
  /** Interval multiplier for each further success in the last box. */
  readonly growthAfterMax: number;
  readonly maxIntervalDays: number;
  /** Boxes lost by a repeated lapse. */
  readonly repeatedLapseDrop: number;
}

export const MASTERY_RULES: MasteryRules = {
  version: 2,
  intervalsDays: [1, 3, 7, 16, 35],
  minGapDays: [0, 1, 2, 4, 8],
  growthAfterMax: 2,
  maxIntervalDays: 120,
  repeatedLapseDrop: 2,
};

export type { Strength };

export { strengthOf };

export type Box = 1 | 2 | 3 | 4 | 5;

export interface ItemState {
  readonly box: Box;
  readonly lastPromotionDay: number;
  readonly dueDay: number;
  readonly intervalDays: number;
  readonly lastCountedOutcome: Outcome;
  /** "Por comprobar": an occasional lapse while known or mastered. */
  readonly toCheck: boolean;
  /** Right at the first attempt at least once with strong evidence. */
  readonly strongFirst: boolean;
  /** Right at the first attempt at least once in each direction (Flags/Capitals). */
  readonly firstInDirection: readonly [boolean, boolean];
  readonly answers: number;
  readonly counted: number;
}

export interface CountedAnswer {
  readonly day: number;
  readonly outcome: Outcome;
  readonly strength: Strength;
  readonly direction?: 0 | 1;
}

const asBox = (n: number): Box => Math.min(5, Math.max(1, n)) as Box;
const intervalOf = (box: Box, rules: MasteryRules) => rules.intervalsDays[box - 1]!;

export function canPromote(
  item: ItemState,
  day: number,
  rules: MasteryRules = MASTERY_RULES,
): boolean {
  return day - item.lastPromotionDay >= rules.minGapDays[Math.min(item.box, 4)]!;
}

/** Applies one answer. Not `counted` (a later answer of the same day): statistics only. */
export function foldAnswer(
  item: ItemState | undefined,
  answer: CountedAnswer,
  counted: boolean,
  rules: MasteryRules,
): ItemState {
  const { day, outcome, strength, direction } = answer;
  const first = outcome === 0;
  const prevDirections = item?.firstInDirection ?? [false, false];
  const variety = {
    strongFirst: (item?.strongFirst ?? false) || (first && strength === 'strong'),
    firstInDirection: [
      prevDirections[0] || (first && direction === 0),
      prevDirections[1] || (first && direction === 1),
    ] as const,
    answers: (item?.answers ?? 0) + 1,
  };

  if (!item) {
    // The first answer to an item is always the first of its day.
    const box: Box = first ? (strength === 'strong' ? 2 : 1) : 1;
    const intervalDays = intervalOf(box, rules);
    return {
      box,
      lastPromotionDay: day,
      dueDay: first ? day + intervalDays : day + 1,
      intervalDays,
      lastCountedOutcome: outcome,
      toCheck: false,
      ...variety,
      counted: 1,
    };
  }
  // Later answers of the same day feed statistics only, never the level (§6.3).
  if (!counted) return { ...item, answers: variety.answers };

  const base = { ...item, ...variety, counted: item.counted + 1, lastCountedOutcome: outcome };
  if (first) {
    // Immediate-memory (weak) evidence cannot confirm a lapsed item.
    if (item.toCheck) {
      if (strength === 'weak') return base;
      return { ...base, toCheck: false, dueDay: day + item.intervalDays };
    }
    if (strength === 'weak' || !canPromote(item, day, rules)) return base;
    const box = asBox(item.box + 1);
    const intervalDays =
      item.box === 5
        ? Math.min(item.intervalDays * rules.growthAfterMax, rules.maxIntervalDays)
        : intervalOf(box, rules);
    return { ...base, box, intervalDays, lastPromotionDay: day, dueDay: day + intervalDays };
  }

  // A lapse (later-attempt or revealed): due tomorrow.
  if (item.box === 1) return { ...base, toCheck: false, dueDay: day + 1 };
  if (item.lastCountedOutcome === 0) return { ...base, toCheck: true, dueDay: day + 1 };
  const box = asBox(item.box - rules.repeatedLapseDrop);
  return { ...base, box, intervalDays: intervalOf(box, rules), toCheck: box >= 2, dueDay: day + 1 };
}

export function itemKey(entity: string, skill: Skill): string {
  return `${entity}|${skill}`;
}

function bySession(a: AnySession, b: AnySession): number {
  return a.t - b.t || (a.i < b.i ? -1 : a.i > b.i ? 1 : 0);
}

/**
 * State of every answered item. Sessions by (t, i), answers in order; deterministic.
 *
 * Future dates (a device clock set ahead, a hand-edited import): with `today`, a session whose
 * local day is after today is left out until that day arrives, then counts on its real day.
 * Stored answers are never changed, and a date that has not arrived can neither keep an item out
 * of its reviews nor override real answers (counting it "as today" would do both).
 */
export function deriveItems(
  doc: ProgressDoc,
  rules: MasteryRules = MASTERY_RULES,
  today?: number,
): ReadonlyMap<string, ItemState> {
  const items = new Map<string, ItemState>();
  /** Item-days whose counted answer has been given. */
  const decided = new Set<string>();
  /** Item-days with a failure so far: no right answer of that day counts any more. */
  const tainted = new Set<string>();
  for (const session of [...doc.sessions].sort(bySession)) {
    const day = localDay(session.t, session.z);
    if (today !== undefined && day > today) continue;
    for (const e of sessionEvidence(session)) {
      const key = itemKey(e.entity, e.skill);
      const dayKey = `${key}#${day}`;
      const item = items.get(key);
      const failed = e.outcome !== 0;
      // The first answer ever creates the item, assisted or not, exactly as before (box 1 or 2).
      const counted = item
        ? !e.assisted && !decided.has(dayKey) && (failed || !tainted.has(dayKey))
        : true;
      if (counted && !e.assisted) decided.add(dayKey);
      if (failed) tainted.add(dayKey);
      const answer: CountedAnswer = {
        day,
        outcome: e.outcome,
        strength: e.strength,
        // An assisted answer proves no direction, even when it is the one that creates the item.
        ...(e.direction === undefined || e.assisted ? {} : { direction: e.direction }),
      };
      items.set(key, foldAnswer(item, answer, counted, rules));
    }
  }
  return items;
}

export type Level = 'new' | 'learning' | 'known' | 'mastered';

function hasVariety(item: ItemState, skill: Skill): boolean {
  if (skill === 'location') return item.strongFirst;
  if (skill === 'shape') return true;
  return item.firstInDirection[0] && item.firstInDirection[1];
}

export function levelOf(item: ItemState | undefined, skill: Skill): Level {
  if (!item) return 'new';
  if (item.box === 1) return 'learning';
  if (item.box >= 4 && hasVariety(item, skill)) return 'mastered';
  return 'known';
}

export function isDue(item: ItemState, day: number): boolean {
  return day >= item.dueDay;
}

/** The "para repasar" marker: to check, or overdue by more than half its interval. */
export function needsReview(item: ItemState, day: number): boolean {
  return item.toCheck || day > item.dueDay + Math.floor(item.intervalDays / 2);
}

export function isRecentError(item: ItemState): boolean {
  return item.lastCountedOutcome !== 0;
}
