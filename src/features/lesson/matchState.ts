import type { Reply } from '../../core/lesson/lesson.ts';
import { createRng, sampleWithoutReplacement } from '../../core/random.ts';

/**
 * Matching exercise: countries on the left, their flags or capitals on the right (identified by
 * the same country ids). Pure. Matching counts as help: the last pair is found by elimination.
 */
export interface MatchState {
  readonly left: readonly string[];
  readonly right: readonly string[];
  /** The side and item picked first, waiting for its pair. */
  readonly picked: { readonly side: 'left' | 'right'; readonly id: string } | null;
  readonly matched: readonly string[];
  /** Per country: the items it was wrongly paired with, in order, without repeats. */
  readonly missed: ReadonlyMap<string, readonly string[]>;
  /** The pair just refused (country, item), for the shake; cleared by the next pick. */
  readonly lastWrong: readonly [string, string] | null;
}

export function createMatch(entities: readonly string[], seed: number): MatchState {
  return {
    left: entities,
    right: sampleWithoutReplacement(entities, entities.length, createRng(seed)),
    picked: null,
    matched: [],
    missed: new Map(),
    lastWrong: null,
  };
}

/** Picks an item of one side: the first pick waits; the second one pairs with it or is refused. */
export function pickItem(s: MatchState, side: 'left' | 'right', id: string): MatchState {
  if (s.matched.includes(id) || !(side === 'left' ? s.left : s.right).includes(id)) return s;
  if (!s.picked || s.picked.side === side) {
    return { ...s, picked: { side, id }, lastWrong: null };
  }
  const country = side === 'left' ? id : s.picked.id;
  const item = side === 'left' ? s.picked.id : id;
  if (country === item) {
    return { ...s, picked: null, matched: [...s.matched, country], lastWrong: null };
  }
  const before = s.missed.get(country) ?? [];
  const missed = new Map(s.missed);
  if (!before.includes(item)) missed.set(country, [...before, item]);
  return { ...s, picked: null, missed, lastWrong: [country, item] };
}

export function matchDone(s: MatchState): boolean {
  return s.matched.length === s.left.length;
}

/** One reply per country, in the order of the exercise: right at once, or what it was confused with. */
export function matchReplies(s: MatchState): readonly Reply[] {
  return s.left.map((entity) => {
    const wrong = s.missed.get(entity) ?? [];
    return { entity, outcome: wrong.length === 0 ? 0 : 2, wrong };
  });
}
