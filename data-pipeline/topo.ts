import { pointToSegmentDistance, polygonArea } from '../src/core/geo/geometry.ts';
import type { BBox, Point, Polygon } from '../src/core/geo/types.ts';

type ArcRings =
  | { readonly type: 'Polygon'; readonly arcs: readonly (readonly number[])[] }
  | { readonly type: 'MultiPolygon'; readonly arcs: readonly (readonly (readonly number[])[])[] };

/** Each ring of a topology polygon as signed arc references (`~i` = arc `i` reversed). */
export function topologyRings(geom: ArcRings): (readonly number[])[] {
  return geom.type === 'Polygon' ? [...geom.arcs] : geom.arcs.flat();
}

export function arcIndex(ref: number): number {
  return ref < 0 ? ~ref : ref;
}

/**
 * Unsigned planar area of a ring rebuilt from unquantized topology arcs, honouring
 * direction: a reversed reference walks its arc backwards. Repeated endpoints add zero.
 */
export function ringAreaFromArcs(
  arcs: readonly (readonly (readonly number[])[])[],
  ring: readonly number[],
): number {
  const points: Point[] = ring.flatMap((ref) => {
    const arc = arcs[arcIndex(ref)]!.map(([x, y]) => [x!, y!] as const);
    return ref < 0 ? arc.reverse() : arc;
  });
  return Math.abs(polygonArea([points]));
}

/**
 * Directed Hausdorff distance (map units): the farthest any original vertex lies from the
 * simplified boundary. Bbox-pruned brute force; fine for a build step.
 */
export function maxVertexDeviation(
  original: readonly Polygon[],
  simplified: readonly Polygon[],
): number {
  const segments: [Point, Point, BBox][] = [];
  for (const ring of simplified.flat()) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      segments.push([
        a,
        b,
        [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])],
      ]);
    });
  }
  let worst = 0;
  for (const p of original.flat(2)) {
    let best = Infinity;
    for (const [a, b, [x0, y0, x1, y1]] of segments) {
      // Lower bound from the segment bbox: skip segments that cannot beat the current best.
      const dx = Math.max(x0 - p[0], 0, p[0] - x1);
      const dy = Math.max(y0 - p[1], 0, p[1] - y1);
      if (dx >= best || dy >= best) continue;
      best = Math.min(best, pointToSegmentDistance(p, a, b));
      if (best === 0) break;
    }
    worst = Math.max(worst, best);
  }
  return worst;
}
