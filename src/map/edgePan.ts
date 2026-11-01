import type { Point } from '../core/geo/types.ts';

/** Usable map area in screen pixels (the viewport minus what bars cover). */
export interface Area {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Largest frame time integrated in one step, so a slow frame never jumps. */
export const EDGE_PAN_MAX_DT_MS = 50;

const axis = (v: number, min: number, max: number, margin: number, speed: number): number => {
  if (v < min + margin) return (speed * Math.min(margin, min + margin - v)) / margin;
  if (v > max - margin) return (-speed * Math.min(margin, v - (max - margin))) / margin;
  return 0;
};

/**
 * Camera velocity (px/s) while dragging near an edge: positive x near the left edge (the map
 * moves right, revealing more on the left). Zero outside the `marginPx` zones; linear with the
 * depth into a zone; `maxSpeed` at or beyond the edge.
 */
export function edgePanVelocity(p: Point, area: Area, marginPx: number, maxSpeed: number): Point {
  return [
    axis(p[0], area.x0, area.x1, marginPx, maxSpeed),
    axis(p[1], area.y0, area.y1, marginPx, maxSpeed),
  ];
}

/**
 * Auto-pan only arms once the pointer has been outside every edge zone during the drag, so
 * grabbing an object next to an edge does not scroll the map by itself.
 */
export function edgePanArmed(armed: boolean, p: Point, area: Area, marginPx: number): boolean {
  if (armed) return true;
  const [vx, vy] = edgePanVelocity(p, area, marginPx, 1);
  return vx === 0 && vy === 0;
}

/** Camera displacement for one frame. */
export function edgePanStep(v: Point, dtMs: number): Point {
  const dt = Math.min(EDGE_PAN_MAX_DT_MS, Math.max(0, dtMs)) / 1000;
  return [v[0] * dt, v[1] * dt];
}
