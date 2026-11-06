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

/** Capitals mode ("Capitales"): the capital of a country, and the country of a capital. */
export const CAPITALS_RULES: ChoiceRules = {
  version: 1,
  questionsPerGame: 10,
  optionsPerQuestion: 4,
  maxAttempts: 2,
  pointsByAttempt: [100, 40],
  autoAdvanceMs: 1200,
};

/** Capital data the mode needs, passed in (core never imports src/data). */
export interface CapitalsData {
  /** Whether the country has a verified capital. */
  hasCapital(countryId: string): boolean;
  /** Option id of the country's decoy city (`city:<wikidata>`), if it has one. */
  decoyOf(countryId: string): string | undefined;
  /** Countries whose capitals are often confused with this one's (curated). */
  confusionOf(countryId: string): readonly string[];
  /** Every text an option shows, one per locale (country id, `cap:<id>` or `city:<wikidata>`). */
  optionLabels(optionId: string): readonly string[];
  /** Texts never offered in a question about this country (e.g. The Hague for the Netherlands). */
  forbiddenLabels(countryId: string): readonly string[];
}

const NEARBY = 8;

/** Option id of a country's capital. */
export const capitalOption = (countryId: string) => `cap:${countryId}`;

export function capitalKinds(direction: Direction): readonly ChoiceKind[] {
  if (direction === 'to-country') return ['capital-to-country'];
  if (direction === 'from-country') return ['country-to-capital'];
  return ['capital-to-country', 'country-to-capital'];
}

export function capitalsEligible(
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  data: CapitalsData,
): readonly string[] {
  return resolveGameSet(set, dataset)
    .map((c) => c.id)
    .filter((id) => data.hasCapital(id));
}

/**
 * capital → country: options are countries. country → capital: options are capitals of other
 * countries of the pool, the country's decoy city and capitals often confused with its own.
 */
export function capitalSource(
  kind: ChoiceKind,
  pool: readonly string[],
  dataset: Pick<MapDataset, 'countries'>,
  data: CapitalsData,
): DistractorSource {
  const inPool = new Set(pool);
  const toCapital = kind === 'country-to-capital';
  const opt = toCapital ? capitalOption : (id: string) => id;
  return {
    optionId: opt,
    similar: (id) => {
      const confused = data
        .confusionOf(id)
        .filter((o) => inPool.has(o))
        .map(opt);
      const decoy = toCapital ? data.decoyOf(id) : undefined;
      return decoy ? [decoy, ...confused] : confused;
    },
    nearby: (id) => nearestIds(id, pool, dataset, NEARBY).map(opt),
    pool: pool.map(opt),
    sameLook: (a, b) => {
      const lb = data.optionLabels(b);
      return data.optionLabels(a).some((l, i) => l === lb[i]);
    },
    forbidden: (id) => {
      const banned = new Set(data.forbiddenLabels(id));
      if (banned.size === 0) return [];
      const decoy = toCapital ? data.decoyOf(id) : undefined;
      const candidates = [...pool.map(opt), ...(decoy ? [decoy] : [])];
      return candidates.filter((o) => data.optionLabels(o).some((l) => banned.has(l)));
    },
  };
}

export function createCapitalsGame(
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  data: CapitalsData,
  seed: number,
  direction: Direction,
  rules: ChoiceRules = CAPITALS_RULES,
): ChoiceGame {
  const pool = capitalsEligible(set, dataset, data);
  return createChoiceGame(
    pool,
    capitalKinds(direction),
    (kind) => capitalSource(kind, pool, dataset, data),
    seed,
    rules,
  );
}

/** Capitals over an explicit, ordered list of countries; distractors still come from the whole set. */
export function createCapitalsGameFor(
  questions: readonly string[],
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  data: CapitalsData,
  seed: number,
  direction: Direction,
  rules: ChoiceRules = CAPITALS_RULES,
): ChoiceGame {
  const pool = capitalsEligible(set, dataset, data);
  return createChoiceGameFor(
    questions,
    capitalKinds(direction),
    (kind) => capitalSource(kind, pool, dataset, data),
    seed,
    rules,
  );
}
