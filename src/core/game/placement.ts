import type { Point } from '../geo/types.ts';

/**
 * How far a dropped piece may be from its true position and still count, as a function of its
 * size. Independent of game sessions and rules so it can be tuned (and tested) on its own.
 * Distances are nominal map kilometres (`kmPerUnit`): exact for areas in the equal-area
 * projection, approximate (a few %) for distances far from its centre; tolerance and error use
 * the same scale, so the comparison is consistent.
 */
export interface PlacementTolerance {
  readonly factor: number;
  readonly minKm: number;
  readonly maxKm: number;
}

/** Provisional values (S4), to be calibrated after playing on an iPhone. */
export const DEFAULT_PLACEMENT_TOLERANCE: PlacementTolerance = {
  factor: 0.3,
  minKm: 25,
  maxKm: 120,
};

/** `clamp(factor · √area, minKm, maxKm)`. Does not depend on zoom or device. */
export function toleranceKm(areaKm2: number, tol: PlacementTolerance): number {
  if (!(tol.factor > 0) || !(tol.minKm > 0) || !(tol.maxKm >= tol.minKm)) {
    throw new Error(`toleranceKm: invalid tolerance ${JSON.stringify(tol)}`);
  }
  if (!(areaKm2 >= 0)) throw new Error(`toleranceKm: invalid area ${areaKm2}`);
  return Math.min(tol.maxKm, Math.max(tol.minKm, tol.factor * Math.sqrt(areaKm2)));
}

/** A piece is only translated, so every point of it has this same error. */
export function placementErrorKm(offset: Point, kmPerUnit: number): number {
  return Math.hypot(offset[0], offset[1]) * kmPerUnit;
}

export function evaluatePlacement(
  offset: Point,
  kmPerUnit: number,
  toleranceKm: number,
): { readonly correct: boolean; readonly errorKm: number } {
  const errorKm = placementErrorKm(offset, kmPerUnit);
  return { correct: errorKm <= toleranceKm, errorKm };
}
