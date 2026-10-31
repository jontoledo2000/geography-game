import type { CountryShape, MapDataset } from '../geo/types.ts';

/**
 * A configurable list of countries that a game session can ask about.
 * Geometry never depends on a GameSet: the dataset holds every shape in coverage.
 */
export interface GameSet {
  readonly id: string;
  readonly name: string;
  readonly region: 'europe';
  /** Human-readable inclusion criteria, citing its source. */
  readonly criteria: string;
  readonly countryIds: readonly string[];
}

export function resolveGameSet(
  set: GameSet,
  dataset: Pick<MapDataset, 'countries'>,
): readonly CountryShape[] {
  const byId = new Map(dataset.countries.map((c) => [c.id, c]));
  const seen = new Set<string>();
  return set.countryIds.map((id) => {
    if (seen.has(id)) throw new Error(`GameSet ${set.id}: duplicated id ${id}`);
    seen.add(id);
    const country = byId.get(id);
    if (!country) throw new Error(`GameSet ${set.id}: id ${id} not found in dataset`);
    return country;
  });
}
