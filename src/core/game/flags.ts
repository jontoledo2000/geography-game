import type { MapDataset } from '../geo/types.ts';
import {
  createChoiceGame,
  createChoiceGameFor,
  type ChoiceGame,
  type ChoiceKind,
  type ChoiceRules,
  type Direction,
  type DistractorSource,
} from './choice.ts';
import { resolveGameSet, type GameSet } from './gameSet.ts';
import { nearestIds } from './nearest.ts';

/** Flags mode ("Banderas"): which country a flag belongs to, and which flag a country has. */
export const FLAGS_RULES: ChoiceRules = {
  version: 1,
  questionsPerGame: 10,
  optionsPerQuestion: 4,
  maxAttempts: 2,
  pointsByAttempt: [100, 40],
  autoAdvanceMs: 1200,
};

/** Flag data the mode needs, passed in (core never imports src/data). */
export interface FlagsData {
  /** Hash of the flag's image, or undefined when the country has no flag. */
  flagHash(countryId: string): string | undefined;
  /** Countries whose flags look alike (curated). */
  similarOf(countryId: string): readonly string[];
  /** The country's name in every locale (to detect options that would read the same). */
  names(countryId: string): readonly string[];
}

const NEARBY = 8;

export function flagKinds(direction: Direction): readonly ChoiceKind[] {
  if (direction === 'to-country') return ['flag-to-country'];
  if (direction === 'from-country') return ['country-to-flag'];
  return ['flag-to-country', 'country-to-flag'];
}

export function flagsEligible(
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  data: FlagsData,
): readonly string[] {
  return resolveGameSet(set, dataset)
    .map((c) => c.id)
    .filter((id) => data.flagHash(id) !== undefined);
}

/** Options are countries in both kinds: shown as names (flag → country) or as flags. */
export function flagSource(
  kind: ChoiceKind,
  pool: readonly string[],
  dataset: Pick<MapDataset, 'countries'>,
  data: FlagsData,
): DistractorSource {
  const inPool = new Set(pool);
  const sameText = (a: string, b: string) => {
    const nb = data.names(b);
    return data.names(a).some((n, i) => n === nb[i]);
  };
  return {
    optionId: (id) => id,
    similar: (id) => data.similarOf(id).filter((o) => inPool.has(o)),
    nearby: (id) => nearestIds(id, pool, dataset, NEARBY),
    pool,
    sameLook:
      kind === 'country-to-flag' ? (a, b) => data.flagHash(a) === data.flagHash(b) : sameText,
  };
}

export function createFlagsGame(
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  data: FlagsData,
  seed: number,
  direction: Direction,
  rules: ChoiceRules = FLAGS_RULES,
): ChoiceGame {
  const pool = flagsEligible(set, dataset, data);
  return createChoiceGame(
    pool,
    flagKinds(direction),
    (kind) => flagSource(kind, pool, dataset, data),
    seed,
    rules,
  );
}

/** Flags over an explicit, ordered list of countries; distractors still come from the whole set. */
export function createFlagsGameFor(
  questions: readonly string[],
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  data: FlagsData,
  seed: number,
  direction: Direction,
  rules: ChoiceRules = FLAGS_RULES,
): ChoiceGame {
  const pool = flagsEligible(set, dataset, data);
  return createChoiceGameFor(
    questions,
    flagKinds(direction),
    (kind) => flagSource(kind, pool, dataset, data),
    seed,
    rules,
  );
}
