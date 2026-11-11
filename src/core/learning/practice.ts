import { isDue, isRecentError, itemKey, type ItemState } from './mastery.ts';
import type { Skill } from './skills.ts';
import type { GroupList } from './groups.ts';
import type { ProgressDoc } from './progress.ts';

/**
 * What a skill practice asks (design S6 Rutas §7): the mastery log chooses. First what the user
 * got wrong, then what is due, then the weakest of what they have seen; a few new countries at
 * most, in the teaching order of the didactic groups.
 */
/** What a practice is chosen from. */
export interface LearningContext {
  readonly doc: ProgressDoc;
  readonly items: ReadonlyMap<string, ItemState>;
  /** Today's local day number. */
  readonly day: number;
  /** Entities each skill can ask about (skillPool); anything else is ignored. */
  readonly pools: Readonly<Record<Skill, readonly string[]>>;
  readonly groups: GroupList;
}

export const PRACTICE_RULES = {
  version: 1,
  /** Countries per practice. */
  size: 10,
  /** New countries per practice. */
  newMax: 3,
} as const;

export interface PracticePicks {
  /** Countries already seen in this skill, most needed first. */
  readonly review: readonly string[];
  /** Countries never seen in this skill: presented before they are asked. */
  readonly fresh: readonly string[];
}

export function practicePicks(ctx: LearningContext, skill: Skill): PracticePicks {
  const pool = new Set(ctx.pools[skill]);
  // Teaching order: the groups of the path first, then anything else the pool has.
  const ordered = [
    ...ctx.groups.groups.flatMap((g) => g.countryIds).filter((id) => pool.has(id)),
    ...ctx.pools[skill],
  ].filter((id, n, list) => list.indexOf(id) === n);

  const seen: { id: string; item: ItemState }[] = [];
  const unseen: string[] = [];
  for (const id of ordered) {
    const item = ctx.items.get(itemKey(id, skill));
    if (item) seen.push({ id, item });
    else unseen.push(id);
  }
  seen.sort(
    (a, b) =>
      Number(isRecentError(b.item)) - Number(isRecentError(a.item)) ||
      Number(isDue(b.item, ctx.day)) - Number(isDue(a.item, ctx.day)) ||
      a.item.box - b.item.box ||
      (a.id < b.id ? -1 : 1),
  );
  const fresh = unseen.slice(0, PRACTICE_RULES.newMax);
  return {
    review: seen.slice(0, PRACTICE_RULES.size - fresh.length).map((c) => c.id),
    fresh,
  };
}
