import {
  CAPITALS_RULES,
  capitalsEligible,
  createCapitalsGameFor,
  type CapitalsData,
} from '../game/capitals.ts';
import {
  createChoiceGameFor,
  type ChoiceQuestion,
  type ChoiceRules,
  type DistractorSource,
} from '../game/choice.ts';
import { createFlagsGameFor, FLAGS_RULES, flagsEligible, type FlagsData } from '../game/flags.ts';
import type { GameSet } from '../game/gameSet.ts';
import { nearestIds } from '../game/nearest.ts';
import type { MapDataset } from '../geo/types.ts';
import type { ChoiceFormat, Exercise } from './exercise.ts';

/**
 * Multiple-choice exercises of a lesson, built by CALLING the generators of the Flags and Capitals
 * modes with one country and a set reduced to the countries the user has seen. Nothing of those
 * modes is modified, so the games replayed by seed keep their questions (design S6 Rutas §6.3).
 */
export interface OptionData {
  readonly dataset: Pick<MapDataset, 'countries'>;
  readonly flags: FlagsData;
  readonly capitals: CapitalsData;
}

export type ChoiceExercise = Extract<Exercise, { readonly kind: 'choice' }>;

const NEARBY = 8;
const FULL_OPTIONS = 4;
const optionsWanted = (format: ChoiceFormat) => (format.endsWith('2') ? 2 : FULL_OPTIONS);

/** Options for "which country is highlighted?": its neighbours first, then any seen country. */
function nameSource(pool: readonly string[], dataset: OptionData['dataset']): DistractorSource {
  return {
    optionId: (id) => id,
    similar: () => [],
    nearby: (id) => nearestIds(id, pool, dataset, NEARBY),
    pool,
    sameLook: (a, b) => a === b,
  };
}

function question(
  entity: string,
  format: ChoiceFormat,
  set: GameSet,
  data: OptionData,
  seed: number,
  count: number,
): ChoiceQuestion | null {
  const { dataset, flags, capitals } = data;
  const withCount = (rules: ChoiceRules): ChoiceRules => ({ ...rules, optionsPerQuestion: count });
  const kind = format.slice(0, 2);
  if (kind === 'mn') {
    const pool = set.countryIds;
    if (!pool.includes(entity)) return null;
    const game = createChoiceGameFor(
      [entity],
      ['flag-to-country'],
      () => nameSource(pool, dataset),
      seed,
      withCount(FLAGS_RULES),
    );
    return game.questions[0]!;
  }
  if (kind === 'fc' || kind === 'cf') {
    if (!flagsEligible(set, dataset, flags).includes(entity)) return null;
    const direction = kind === 'fc' ? 'to-country' : 'from-country';
    return createFlagsGameFor(
      [entity],
      set,
      dataset,
      flags,
      seed,
      direction,
      withCount(FLAGS_RULES),
    ).questions[0]!;
  }
  if (!capitalsEligible(set, dataset, capitals).includes(entity)) return null;
  const direction = kind === 'kc' ? 'to-country' : 'from-country';
  return createCapitalsGameFor(
    [entity],
    set,
    dataset,
    capitals,
    seed,
    direction,
    withCount(CAPITALS_RULES),
  ).questions[0]!;
}

/**
 * One multiple-choice exercise about `entity`, with options taken from the `seen` countries (in
 * `base`). Fewer options when there are not enough to choose from; null when there is nothing to
 * choose from, or when the country cannot be asked about in that skill. Never throws.
 */
export function choiceExercise(
  entity: string,
  format: ChoiceFormat,
  seen: readonly string[],
  base: GameSet,
  data: OptionData,
  seed: number,
): ChoiceExercise | null {
  const known = new Set(data.dataset.countries.map((c) => c.id));
  const countryIds = [...new Set(seen)].filter((id) => known.has(id));
  if (!countryIds.includes(entity)) return null;
  const set: GameSet = { ...base, id: 'lesson', countryIds };
  for (let count = optionsWanted(format); count >= 2; count--) {
    try {
      const q = question(entity, format, set, data, seed, count);
      if (!q) return null;
      return { kind: 'choice', entity, format, options: q.options, correctId: q.correctId };
    } catch {
      // Not enough distinct options for this count: try with one fewer.
    }
  }
  return null;
}
