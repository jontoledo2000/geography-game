import {
  itemKey,
  levelOf,
  needsReview,
  type ItemState,
  type Level,
} from '../../core/learning/mastery.ts';
import type { Skill } from '../../core/learning/skills.ts';
import type { FillKind } from '../../map/MapView.tsx';

/** Map tint of a level: one hue, three intensities (spec §8.1); new countries keep the land colour. */
export function fillOf(level: Level): FillKind | null {
  if (level === 'learning') return 'tint-1';
  if (level === 'known') return 'tint-2';
  if (level === 'mastered') return 'tint-3';
  return null;
}

export interface AtlasSummary {
  readonly levels: ReadonlyMap<string, Level>;
  /** Countries with the "para repasar" marker. */
  readonly review: ReadonlySet<string>;
  readonly counts: Readonly<Record<Level, number>>;
  /** Size of the pool: what the totals are out of. */
  readonly total: number;
}

/** Levels of every entity of `pool` for one skill (entities outside the pool are ignored). */
export function atlasSummary(
  items: ReadonlyMap<string, ItemState>,
  pool: readonly string[],
  skill: Skill,
  day: number,
): AtlasSummary {
  const levels = new Map<string, Level>();
  const review = new Set<string>();
  const counts: Record<Level, number> = { new: 0, learning: 0, known: 0, mastered: 0 };
  for (const entity of pool) {
    const item = items.get(itemKey(entity, skill));
    const level = levelOf(item, skill);
    levels.set(entity, level);
    counts[level] += 1;
    if (item && needsReview(item, day)) review.add(entity);
  }
  return { levels, review, counts, total: pool.length };
}

/** The `fills` map for MapView. */
export function fillsOf(levels: ReadonlyMap<string, Level>): ReadonlyMap<string, FillKind> {
  const out = new Map<string, FillKind>();
  for (const [id, level] of levels) {
    const fill = fillOf(level);
    if (fill) out.set(id, fill);
  }
  return out;
}
