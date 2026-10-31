import type { BBox, Point, Polygon, Ring } from './types.ts';

/** Signed shoelace area. Positive for exterior rings in our y-down convention. */
export function ringArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [x1, y1] = ring[i]!;
    const [x2, y2] = ring[(i + 1) % n]!;
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

/** Unsigned area of the exterior minus its holes, independent of winding. */
export function polygonArea(polygon: Polygon): number {
  const [exterior, ...holes] = polygon;
  if (!exterior) return 0;
  return holes.reduce(
    (area, hole) => area - Math.abs(ringArea(hole)),
    Math.abs(ringArea(exterior)),
  );
}

/** Even-odd rule across all rings, so holes (enclaves) are excluded. */
export function pointInPolygon([px, py]: Point, polygon: Polygon): boolean {
  let inside = false;
  for (const ring of polygon) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!;
      const [xj, yj] = ring[j]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
  }
  return inside;
}

export function pointToSegmentDistance([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Distance to the polygon's boundary, or 0 when the point is inside. */
export function distanceToPolygon(p: Point, polygon: Polygon): number {
  if (pointInPolygon(p, polygon)) return 0;
  let min = Infinity;
  for (const ring of polygon) {
    for (let i = 0, n = ring.length; i < n; i++) {
      min = Math.min(min, pointToSegmentDistance(p, ring[i]!, ring[(i + 1) % n]!));
    }
  }
  return min;
}

export function bboxOf(polygons: readonly Polygon[]): BBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const [x, y] of ring) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (minX === Infinity) throw new Error('bboxOf: empty geometry');
  return [minX, minY, maxX, maxY];
}
