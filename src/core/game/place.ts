import type { PiecePolicy } from '../geo/piece.ts';
import type { MapDataset } from '../geo/types.ts';
import { createRng, sampleWithoutReplacement } from '../random.ts';
import { resolveGameSet, type GameSet } from './gameSet.ts';
import { DEFAULT_PLACEMENT_TOLERANCE, type PlacementTolerance } from './placement.ts';
import { createSession, type SessionRules, type SessionState } from './session.ts';

/** Place Countries: a country's silhouette is dragged to its position on the map. */
export interface PlaceRules extends SessionRules {
  /** Bumped when a change would make an existing seed produce a different game. */
  readonly version: 1;
  readonly questionsPerGame: number;
  readonly autoAdvanceMs: number;
  readonly tolerance: PlacementTolerance;
  readonly piecePolicy: PiecePolicy;
}

export const PLACE_RULES: PlaceRules = {
  version: 1,
  questionsPerGame: 10,
  maxAttempts: 3,
  pointsByAttempt: [100, 60, 30],
  autoAdvanceMs: 1200,
  tolerance: DEFAULT_PLACEMENT_TOLERANCE,
  piecePolicy: { kind: 'main-cluster', maxGapKm: 400 },
};

export type PlaceExclusionReason = 'clipped' | 'impractical';

/**
 * Countries Place never asks about (they stay in the dataset, on the map and in Locate).
 * An explicit list, not an area threshold; reasons in docs/geo/place-countries.md.
 */
export const PLACE_EXCLUSIONS: Readonly<Record<string, PlaceExclusionReason>> = {
  RUS: 'clipped',
  KAZ: 'clipped',
  VAT: 'impractical',
  MCO: 'impractical',
  SMR: 'impractical',
};

/** Countries of `set` that Place can ask about, in the set's order. */
export function placeableIds(
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
): readonly string[] {
  return resolveGameSet(set, dataset)
    .map((c) => c.id)
    .filter((id) => !Object.hasOwn(PLACE_EXCLUSIONS, id));
}

export function createPlaceGame(
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
  seed: number,
  rules: PlaceRules = PLACE_RULES,
): SessionState {
  const ids = placeableIds(set, dataset);
  if (ids.length < rules.questionsPerGame) {
    throw new Error(
      `GameSet ${set.id} has ${ids.length} placeable countries; Place needs ${rules.questionsPerGame}`,
    );
  }
  return createSession(
    sampleWithoutReplacement(ids, rules.questionsPerGame, createRng(seed)),
    seed,
  );
}

/**
 * Session answer id of the n-th attempt. Unique per attempt, so the session never reports
 * `repeated`: the Check button (disabled until the piece moves) prevents repeats instead.
 */
export function placeAnswerId(attempt: number): string {
  return `drop-${attempt}`;
}
