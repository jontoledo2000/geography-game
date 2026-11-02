import type { MapDataset } from '../geo/types.ts';

/**
 * The `n` countries of `pool` nearest to `countryId`, by distance between label points (map
 * units), closest first; ties broken by id so the result never depends on the pool's order.
 */
export function nearestIds(
  countryId: string,
  pool: readonly string[],
  dataset: Pick<MapDataset, 'countries'>,
  n: number,
): readonly string[] {
  const byId = new Map(dataset.countries.map((c) => [c.id, c]));
  const from = byId.get(countryId);
  if (!from) throw new Error(`nearestIds: unknown country ${countryId}`);
  const [x, y] = from.labelPoint;
  return pool
    .filter((id) => id !== countryId && byId.has(id))
    .map((id) => {
      const [px, py] = byId.get(id)!.labelPoint;
      return { id, d: Math.hypot(px - x, py - y) };
    })
    .sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1))
    .slice(0, n)
    .map((e) => e.id);
}
