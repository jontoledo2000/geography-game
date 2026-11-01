import { bboxOf, polygonArea } from './geometry.ts';
import type { BBox, CountryShape, Point, Polygon } from './types.ts';

/**
 * Which polygons of a country form the draggable piece. `full`: all of them (future use).
 * `main-cluster`: the largest polygon plus those whose bbox lies within `maxGapKm` of its bbox
 * (no chaining), so remote archipelagos do not make the piece huge or hint at the region.
 */
export type PiecePolicy =
  { readonly kind: 'full' } | { readonly kind: 'main-cluster'; readonly maxGapKm: number };

export interface Piece {
  readonly countryId: string;
  readonly policy: PiecePolicy;
  /** Indices into `CountryShape.polygons`. */
  readonly includedPolygons: readonly number[];
  readonly omittedPolygons: readonly number[];
  /** Bbox of the included polygons only (map units). */
  readonly bbox: BBox;
  /** Projected area of the included polygons (equal-area projection: exact). */
  readonly areaKm2: number;
}

/** Euclidean distance between two rectangles (0 when they overlap or touch). */
function bboxGap(a: BBox, b: BBox): number {
  const dx = Math.max(0, a[0] - b[2], b[0] - a[2]);
  const dy = Math.max(0, a[1] - b[3], b[1] - a[3]);
  return Math.hypot(dx, dy);
}

export function pieceOf(country: CountryShape, policy: PiecePolicy, kmPerUnit: number): Piece {
  const areas = country.polygons.map(polygonArea);
  const all = country.polygons.map((_, i) => i);
  let included = all;
  if (policy.kind === 'main-cluster') {
    const mainIndex = areas.reduce((best, a, i) => (a > areas[best]! ? i : best), 0);
    const mainBox = bboxOf([country.polygons[mainIndex]!]);
    const maxGap = policy.maxGapKm / kmPerUnit;
    included = all.filter(
      (i) => i === mainIndex || bboxGap(bboxOf([country.polygons[i]!]), mainBox) <= maxGap,
    );
  }
  const kept = new Set(included);
  return {
    countryId: country.id,
    policy,
    includedPolygons: included,
    omittedPolygons: all.filter((i) => !kept.has(i)),
    bbox: bboxOf(included.map((i) => country.polygons[i]!)),
    areaKm2: included.reduce((s, i) => s + areas[i]!, 0) * kmPerUnit * kmPerUnit,
  };
}

export function piecePolygons(country: CountryShape, piece: Piece): readonly Polygon[] {
  return piece.includedPolygons.map((i) => country.polygons[i]!);
}

export function bboxCentre([minX, minY, maxX, maxY]: BBox): Point {
  return [(minX + maxX) / 2, (minY + maxY) / 2];
}

/**
 * Limits `offset` so the centre of the piece's bbox stays inside `coverage`: the piece can never
 * be lost where the camera cannot reach. Parts of the geometry may still stick out.
 */
export function clampPieceOffset(offset: Point, piece: Piece, coverage: BBox): Point {
  const [cx, cy] = bboxCentre(piece.bbox);
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  return [
    clamp(offset[0], coverage[0] - cx, coverage[2] - cx),
    clamp(offset[1], coverage[1] - cy, coverage[3] - cy),
  ];
}
