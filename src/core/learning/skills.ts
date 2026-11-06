import { capitalsEligible, type CapitalsData } from '../game/capitals.ts';
import { flagsEligible, type FlagsData } from '../game/flags.ts';
import { resolveGameSet, type GameSet } from '../game/gameSet.ts';
import { placeableIds } from '../game/place.ts';
import type { MapDataset } from '../geo/types.ts';

/** The four game modes. */
export type ModeId = 'locate' | 'place' | 'flags' | 'capitals';

/** What is known about an entity: where it is, its shape, its flag, its capital. */
export type Skill = 'location' | 'shape' | 'flag' | 'capital';

export const SKILLS: readonly Skill[] = ['location', 'shape', 'flag', 'capital'];

const MODE_OF: Readonly<Record<Skill, ModeId>> = {
  location: 'locate',
  shape: 'place',
  flag: 'flags',
  capital: 'capitals',
};

const SKILL_OF: Readonly<Record<ModeId, Skill>> = {
  locate: 'location',
  place: 'shape',
  flags: 'flag',
  capitals: 'capital',
};

export function skillOfMode(mode: ModeId): Skill {
  return SKILL_OF[mode];
}

export function modeOfSkill(skill: Skill): ModeId {
  return MODE_OF[skill];
}

export interface SkillData {
  readonly flags: FlagsData;
  readonly capitals: CapitalsData;
}

/**
 * Entities of `set` that a skill can ask about: the same eligibility the game modes use, so totals
 * shown anywhere in the app always match what can actually be played.
 */
export function skillPool(
  skill: Skill,
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  data: SkillData,
): readonly string[] {
  switch (skill) {
    case 'location':
      return resolveGameSet(set, dataset).map((c) => c.id);
    case 'shape':
      return placeableIds(set, dataset);
    case 'flag':
      return flagsEligible(set, dataset, data.flags);
    case 'capital':
      return capitalsEligible(set, dataset, data.capitals);
  }
}
