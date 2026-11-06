import type { GameSet } from '../game/gameSet.ts';

/** A few entities presented together in a guided session (spec §7.3). Data, like a GameSet. */
export interface DidacticGroup {
  readonly id: string;
  readonly countryIds: readonly string[];
}

/** The ordered groups of one GameSet; they must partition it exactly. */
export interface GroupList {
  readonly setId: string;
  readonly groups: readonly DidacticGroup[];
}

export function checkPartition(
  list: GroupList,
  set: GameSet,
): { duplicates: readonly string[]; missing: readonly string[]; extra: readonly string[] } {
  const all = list.groups.flatMap((g) => g.countryIds);
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const id of all) {
    if (seen.has(id) && !duplicates.includes(id)) duplicates.push(id);
    seen.add(id);
  }
  return {
    duplicates,
    missing: set.countryIds.filter((id) => !seen.has(id)),
    extra: [...seen].filter((id) => !set.countryIds.includes(id)),
  };
}

/** `base` restricted to the group: answers outside it become "not in this game" notices. */
export function groupGameSet(group: DidacticGroup, base: GameSet): GameSet {
  return {
    id: `group:${group.id}`,
    name: base.name,
    region: base.region,
    criteria: `Didactic group ${group.id} of ${base.id}`,
    countryIds: group.countryIds,
  };
}
