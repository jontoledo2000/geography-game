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

/** Screen pixels at each edge covered by something drawn over the map (e.g. a bottom sheet). */
export interface ScreenInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/**
 * Camera that shows `bounds` centred and as large as fits with `paddingPx`, zoomed in at least
 * to `minK` when given (e.g. so a small country's marker appears), within the limits. With
 * `insets`, it frames them in the part of the viewport left uncovered.
 */
export function frameBounds(
  bounds: BBox,
  viewport: Viewport,
  limits: CameraLimits,
  opts: { readonly paddingPx: number; readonly minK?: number; readonly insets?: ScreenInsets },
): Camera {
  const { top = 0, right = 0, bottom = 0, left = 0 } = opts.insets ?? {};
  const open = {
    width: Math.max(1, viewport.width - left - right),
    height: Math.max(1, viewport.height - top - bottom),
  };
  const fit = fitBounds(bounds, open, opts.paddingPx);
  const cx = (bounds[0] + bounds[2]) / 2;
  const cy = (bounds[1] + bounds[3]) / 2;
  const at = (k: number) =>
    clampCamera(
      { k, x: left + open.width / 2 - cx * k, y: top + open.height / 2 - cy * k },
      limits,
      viewport,
    );
  const k0 = Math.min(limits.maxK, Math.max(limits.minK, fit.k, opts.minK ?? 0));
  const camera = at(k0);
  if (!opts.insets) return camera;
  // Near the edge of the map the clamp can keep the bounds under an inset (the map may not leave
  // the viewport): zoom in, step by step, until they lie in the open part; when they never do
  // (a country with remote islands at the edge of the map), keep the zoom that shows most of them.
  const shown = (c: Camera) => {
    const [x0, y0] = mapToScreen(c, [bounds[0], bounds[1]]);
    const [x1, y1] = mapToScreen(c, [bounds[2], bounds[3]]);
    const w = Math.max(0, Math.min(x1, viewport.width - right) - Math.max(x0, left));
    const h = Math.max(0, Math.min(y1, viewport.height - bottom) - Math.max(y0, top));
    return (w * h) / Math.max(1e-9, (x1 - x0) * (y1 - y0));
  };
  const kMax = Math.min(limits.maxK, fitBounds(bounds, open, 0).k);
  const steps: number[] = [];
  for (let k = k0 * 1.1; k < kMax; k *= 1.1) steps.push(k);
  steps.push(kMax);
  let best = camera;
  let bestShown = shown(camera);
  for (const k of steps) {
    if (bestShown >= 1 || k <= k0) break;
    const c = at(k);
    const f = shown(c);
    if (f > bestShown) [best, bestShown] = [c, f];
  }
  return best;
}
