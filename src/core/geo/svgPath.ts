import type { Polygon } from './types.ts';

/**
 * One `d` string for a whole country: every ring becomes a closed subpath.
 * Render with `fill-rule="evenodd"` so holes stay empty.
 */
export function polygonsToSvgPath(polygons: readonly Polygon[]): string {
  let d = '';
  for (const polygon of polygons) {
    for (const ring of polygon) {
      ring.forEach(([x, y], i) => {
        d += `${i === 0 ? 'M' : 'L'}${x},${y}`;
      });
      if (ring.length > 0) d += 'Z';
    }
  }
  return d;
}
