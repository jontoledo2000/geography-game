import type { MapDataset } from '../geo/types.ts';
import { createRng, sampleWithoutReplacement } from '../random.ts';
import { resolveGameSet, type GameSet } from './gameSet.ts';
import { createSession, type SessionRules, type SessionState } from './session.ts';

/** Locate Countries: a country's name is shown and the player finds it on the map. */
export interface LocateRules extends SessionRules {
  /** Bumped when a change would make an existing seed produce a different game. */
  readonly version: 1;
  readonly questionsPerGame: number;
  /** Delay before moving on after a correct answer. */
  readonly autoAdvanceMs: number;
}

export const LOCATE_RULES: LocateRules = {
  version: 1,
  questionsPerGame: 10,
  maxAttempts: 3,
  pointsByAttempt: [100, 60, 30],
  autoAdvanceMs: 1200,
};

export function createLocateGame(
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  seed: number,
  rules: LocateRules = LOCATE_RULES,
): SessionState {
  const ids = resolveGameSet(set, dataset).map((c) => c.id);
  if (ids.length < rules.questionsPerGame) {
    throw new Error(
      `GameSet ${set.id} has ${ids.length} countries; Locate needs ${rules.questionsPerGame}`,
    );
  }
  return createSession(
    sampleWithoutReplacement(ids, rules.questionsPerGame, createRng(seed)),
    seed,
  );
}

export type LocateAnswer =
  /** A country of the game: counts as an attempt when wrong. */
  | { readonly kind: 'evaluate'; readonly correct: boolean }
  /** A territory or a country outside the GameSet: a notice, never an attempt. */
  | {
      readonly kind: 'not-in-game';
      readonly id: string;
      readonly reason: 'territory' | 'outside-set';
    }
  /** Sea, nothing selected, unknown id, or not waiting for an answer. */
  | { readonly kind: 'ignore' };

export function classifyLocateAnswer(
  state: SessionState,
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  selectedId: string | null,
): LocateAnswer {
  if (state.phase.kind !== 'asking' || selectedId === null) return { kind: 'ignore' };
  const country = dataset.countries.find((c) => c.id === selectedId);
  if (!country) return { kind: 'ignore' };
  if (!set.countryIds.includes(selectedId)) {
    return {
      kind: 'not-in-game',
      id: selectedId,
      reason: country.status === 'territory' ? 'territory' : 'outside-set',
    };
  }
  return { kind: 'evaluate', correct: selectedId === state.questions[state.index] };
}
