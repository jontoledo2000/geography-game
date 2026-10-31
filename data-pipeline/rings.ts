import { pointInPolygon, ringArea } from '../src/core/geo/geometry.ts';
import type { Point, Polygon, Ring } from '../src/core/geo/types.ts';

/**
 * Rounds coordinates, removes the GeoJSON closing point and consecutive
 * duplicates. Returns null when fewer than 3 distinct points (or zero area) remain.
 */
export function cleanRing(ring: readonly (readonly number[])[], decimals: number): Ring | null {
  const factor = 10 ** decimals;
  const out: Point[] = [];
  for (const coords of ring) {
    const p: Point = [
      Math.round(coords[0]! * factor) / factor,
      Math.round(coords[1]! * factor) / factor,
    ];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (out.length > 1 && first![0] === last![0] && first![1] === last![1]) out.pop();
  if (out.length < 3 || ringArea(out) === 0) return null;
  return out;
}

/**
 * Groups loose rings into polygons. Classification is by winding (positive =
 * exterior, as produced by d3 projection and topojson in y-down space); each
 * hole goes to the smallest exterior that contains it. Holes with no container
 * are reversed into exteriors rather than silently dropped.
 */
export function ringsToPolygons(rings: readonly Ring[]): Polygon[] {
  const exteriors: Ring[] = [];
  const holes: Ring[] = [];
  for (const ring of rings) (ringArea(ring) > 0 ? exteriors : holes).push(ring);

  const owners = exteriors
    .map((ring) => ({ ring, area: ringArea(ring), holes: [] as Ring[] }))
    .sort((a, b) => a.area - b.area);

  for (const hole of holes) {
    const owner = owners.find((o) => pointInPolygon(hole[0]!, [o.ring]));
    if (owner) owner.holes.push(hole);
    else owners.push({ ring: [...hole].reverse(), area: -ringArea(hole), holes: [] });
  }
  return owners.map((o) => [o.ring, ...o.holes]);
}
