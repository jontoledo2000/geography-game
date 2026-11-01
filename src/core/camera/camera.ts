import type { BBox, Point } from '../geo/types.ts';

/**
 * Pan/zoom state of the map: `screen = map · k + (x, y)`, in CSS pixels.
 * The single source of truth for what the map shows; every gesture maps to one of the
 * pure functions below.
 */
export interface Camera {
  readonly x: number;
  readonly y: number;
  readonly k: number;
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export interface CameraLimits {
  /** The camera never shows beyond these map bounds on an axis where the map is bigger than the viewport. */
  readonly bounds: BBox;
  readonly minK: number;
  readonly maxK: number;
}

export const DEFAULT_MAX_ZOOM = 32;

export function mapToScreen(c: Camera, [x, y]: Point): Point {
  return [x * c.k + c.x, y * c.k + c.y];
}

export function screenToMap(c: Camera, [x, y]: Point): Point {
  return [(x - c.x) / c.k, (y - c.y) / c.k];
}

/** Camera that shows `bounds` as large as possible, centred, leaving `paddingPx` on every side. */
export function fitBounds(bounds: BBox, viewport: Viewport, paddingPx: number): Camera {
  const [minX, minY, maxX, maxY] = bounds;
  const availW = Math.max(1, viewport.width - 2 * paddingPx);
  const availH = Math.max(1, viewport.height - 2 * paddingPx);
  const k = Math.min(availW / Math.max(maxX - minX, 1e-9), availH / Math.max(maxY - minY, 1e-9));
  return {
    k,
    x: (viewport.width - (maxX - minX) * k) / 2 - minX * k,
    y: (viewport.height - (maxY - minY) * k) / 2 - minY * k,
  };
}

/** Zoom out at most until `bounds` fits the viewport; zoom in at most `maxZoom` times that. */
export function limitsFor(
  bounds: BBox,
  viewport: Viewport,
  maxZoom: number = DEFAULT_MAX_ZOOM,
): CameraLimits {
  const minK = fitBounds(bounds, viewport, 0).k;
  return { bounds, minK, maxK: minK * maxZoom };
}

/** Offset on one axis: centred when the map is smaller than the viewport, otherwise kept inside it. */
function clampAxis(offset: number, min: number, max: number, k: number, size: number): number {
  const extent = (max - min) * k;
  if (extent <= size) return (size - extent) / 2 - min * k;
  return Math.min(-min * k, Math.max(size - max * k, offset));
}

export function clampCamera(c: Camera, limits: CameraLimits, viewport: Viewport): Camera {
  const [minX, minY, maxX, maxY] = limits.bounds;
  const k = Math.min(limits.maxK, Math.max(limits.minK, c.k));
  return {
    k,
    x: clampAxis(c.x, minX, maxX, k, viewport.width),
    y: clampAxis(c.y, minY, maxY, k, viewport.height),
  };
}

/** Scales by `factor` keeping the map point under `screenPoint` fixed (before clamping). */
export function zoomAt(
  c: Camera,
  factor: number,
  screenPoint: Point,
  limits: CameraLimits,
  viewport: Viewport,
): Camera {
  const k = Math.min(limits.maxK, Math.max(limits.minK, c.k * factor));
  const [mx, my] = screenToMap(c, screenPoint);
  return clampCamera(
    { k, x: screenPoint[0] - mx * k, y: screenPoint[1] - my * k },
    limits,
    viewport,
  );
}

export function panBy(
  c: Camera,
  dx: number,
  dy: number,
  limits: CameraLimits,
  viewport: Viewport,
): Camera {
  return clampCamera({ k: c.k, x: c.x + dx, y: c.y + dy }, limits, viewport);
}

/**
 * Two-finger gesture relative to its start: scale = ratio of finger distances; the map point
 * under the starting midpoint follows the current midpoint (zoom and pan at once).
 */
export function pinch(
  start: Camera,
  from: readonly [Point, Point],
  to: readonly [Point, Point],
  limits: CameraLimits,
  viewport: Viewport,
): Camera {
  const dist = ([a, b]: readonly [Point, Point]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mid = ([a, b]: readonly [Point, Point]): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const d0 = dist(from);
  const factor = d0 > 0 ? dist(to) / d0 : 1;
  const k = Math.min(limits.maxK, Math.max(limits.minK, start.k * factor));
  const [mx, my] = screenToMap(start, mid(from));
  const [sx, sy] = mid(to);
  return clampCamera({ k, x: sx - mx * k, y: sy - my * k }, limits, viewport);
}

/** Camera for a new viewport size (resize, rotation) that keeps the map point at the centre. */
export function resizeCamera(
  c: Camera,
  from: Viewport,
  to: Viewport,
  limits: CameraLimits,
): Camera {
  const [cx, cy] = screenToMap(c, [from.width / 2, from.height / 2]);
  const k = Math.min(limits.maxK, Math.max(limits.minK, c.k));
  return clampCamera({ k, x: to.width / 2 - cx * k, y: to.height / 2 - cy * k }, limits, to);
}

/**
 * Animation step from `a` (t = 0) to `b` (t = 1): the map point at the viewport centre moves
 * linearly and the zoom changes geometrically, so zooming feels uniform.
 */
export function interpolateCamera(a: Camera, b: Camera, t: number, viewport: Viewport): Camera {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const centre: Point = [viewport.width / 2, viewport.height / 2];
  const [ax, ay] = screenToMap(a, centre);
  const [bx, by] = screenToMap(b, centre);
  const k = a.k * (b.k / a.k) ** t;
  const mx = ax + (bx - ax) * t;
  const my = ay + (by - ay) * t;
  return { k, x: centre[0] - mx * k, y: centre[1] - my * k };
}

/**
 * Camera that shows `bounds` centred and as large as fits with `paddingPx`, zoomed in at least
 * to `minK` when given (e.g. so a small country's marker appears), within the limits.
 */
export function frameBounds(
  bounds: BBox,
  viewport: Viewport,
  limits: CameraLimits,
  opts: { readonly paddingPx: number; readonly minK?: number },
): Camera {
  const fit = fitBounds(bounds, viewport, opts.paddingPx);
  const k = Math.min(limits.maxK, Math.max(limits.minK, fit.k, opts.minK ?? 0));
  const cx = (bounds[0] + bounds[2]) / 2;
  const cy = (bounds[1] + bounds[3]) / 2;
  return clampCamera(
    { k, x: viewport.width / 2 - cx * k, y: viewport.height / 2 - cy * k },
    limits,
    viewport,
  );
}
