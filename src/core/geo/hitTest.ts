import {
  clampCamera,
  mapToScreen,
  screenToMap,
  type Camera,
  type CameraLimits,
  type Viewport,
} from '../camera/camera.ts';
import { distanceToPolygon, pointInPolygon } from './geometry.ts';
import type { BBox, CountryShape, Point } from './types.ts';

export interface HitOptions {
  /** Radius of the drawn marker disc: touching it selects that country. */
  readonly markerVisibleRadiusPx: number;
  /** Radius within which a marker competes with whatever lies under the pointer (≈ a fingertip). */
  readonly markerTouchRadiusPx: number;
  /** A country whose bbox is smaller than this on screen is drawn and selected through a marker. */
  readonly minScreenSizePx: number;
  /** A tap at sea this close to a coast still counts for that country. */
  readonly coastTolerancePx: number;
  /**
   * When false, small countries have no marker at all (no disc, no touch radius): they are only
   * selectable by geometry or coast tolerance, so no invisible ambiguous zones exist.
   */
  readonly showMarkers: boolean;
}

export const DEFAULT_HIT_OPTIONS: HitOptions = {
  markerVisibleRadiusPx: 8,
  markerTouchRadiusPx: 22,
  minScreenSizePx: 12,
  coastTolerancePx: 8,
  showMarkers: true,
};

/**
 * When small-country markers exist: always, or only once the viewport's shorter side shows at
 * most `maxVisibleSpan` map units (a regional view), so an overview never hints at them.
 */
export type MarkerPolicy = 'always' | { readonly maxVisibleSpan: number };

export function markersVisible(policy: MarkerPolicy, k: number, viewport: Viewport): boolean {
  if (policy === 'always') return true;
  return Math.min(viewport.width, viewport.height) / k <= policy.maxVisibleSpan;
}

/** The smallest zoom at which `policy` shows markers in `viewport` (0 for 'always'). */
export function minKForMarkers(policy: MarkerPolicy, viewport: Viewport): number {
  if (policy === 'always') return 0;
  return Math.min(viewport.width, viewport.height) / policy.maxVisibleSpan;
}

export type HitResult =
  | {
      readonly kind: 'country';
      readonly id: string;
      readonly via: 'geometry' | 'marker' | 'tolerance';
    }
  /**
   * Several plausible countries: the caller must not pick one. `focus` is a small map-space box
   * around the pointer and the competing markers, meant for a contextual zoom (`zoomToFocus`).
   */
  | { readonly kind: 'ambiguous'; readonly ids: readonly string[]; readonly focus: BBox }
  | { readonly kind: 'none' };

export function needsMarker(country: CountryShape, k: number, opts: HitOptions): boolean {
  const [minX, minY, maxX, maxY] = country.bbox;
  return Math.max(maxX - minX, maxY - minY) * k < opts.minScreenSizePx;
}

const inBBox = ([x, y]: Point, [minX, minY, maxX, maxY]: BBox, margin = 0) =>
  x >= minX - margin && x <= maxX + margin && y >= minY - margin && y <= maxY + margin;

/**
 * Resolves a pointer position to a country. Unambiguous geometry wins; markers and coast
 * tolerance only help where geometry is too small or the pointer is just off a coast. When more
 * than one country is plausible, the result says so instead of guessing.
 *
 * `bounds` (the dataset coverage): geometry is clipped there, so beyond it nothing is selectable,
 * not even by coast tolerance against the clipped edge.
 */
export function hitTest(
  countries: readonly CountryShape[],
  camera: Camera,
  screenPoint: Point,
  opts: HitOptions = DEFAULT_HIT_OPTIONS,
  bounds?: BBox,
): HitResult {
  const p = screenToMap(camera, screenPoint);
  if (bounds && !inBBox(p, bounds)) return { kind: 'none' };

  // 1. Exact geometry. Enclaves are holes of their container, so at most one should match.
  const inside = countries.filter(
    (c) => inBBox(p, c.bbox) && c.polygons.some((poly) => pointInPolygon(p, poly)),
  );

  // 2. Markers of small countries near the pointer, nearest first.
  const markers = countries
    .filter((c) => opts.showMarkers && needsMarker(c, camera.k, opts))
    .map((c) => {
      const [sx, sy] = mapToScreen(camera, c.labelPoint);
      return { c, d: Math.hypot(sx - screenPoint[0], sy - screenPoint[1]) };
    })
    .filter((m) => m.d <= opts.markerTouchRadiusPx)
    .sort((a, b) => a.d - b.d);

  const ambiguous = (ids: readonly string[]): HitResult => ({
    kind: 'ambiguous',
    ids,
    focus: focusBox(
      p,
      markers.map((m) => m.c.labelPoint),
      opts.markerTouchRadiusPx / camera.k,
    ),
  });
  const unique = (ids: readonly string[]) => [...new Set(ids)];

  // 3a. The pointer is on a drawn marker disc: that is what the player sees and touches.
  const onDisc = markers.filter((m) => m.d <= opts.markerVisibleRadiusPx);
  if (onDisc.length === 1) return { kind: 'country', id: onDisc[0]!.c.id, via: 'marker' };
  if (onDisc.length > 1) return ambiguous(onDisc.map((m) => m.c.id));

  // 3b. On land: geometry, unless a small country's marker is within reach of the finger.
  if (inside.length > 0) {
    const ids = unique([...inside.map((c) => c.id), ...markers.map((m) => m.c.id)]);
    return ids.length === 1 ? { kind: 'country', id: ids[0]!, via: 'geometry' } : ambiguous(ids);
  }

  // 3c. At sea: nearby markers and coasts within tolerance.
  const tol = opts.coastTolerancePx / camera.k;
  let coasts = countries.filter(
    (c) => inBBox(p, c.bbox, tol) && c.polygons.some((poly) => distanceToPolygon(p, poly) <= tol),
  );
  // With markers hidden, a tiny country must not turn a neighbour's coast into an ambiguous zone
  // (that would hint where it is). It keeps its tolerance only when it is alone (e.g. Malta).
  if (!opts.showMarkers) {
    const large = coasts.filter((c) => !needsMarker(c, camera.k, opts));
    if (large.length > 0) coasts = large;
  }
  const ids = unique([...markers.map((m) => m.c.id), ...coasts.map((c) => c.id)]);
  if (ids.length === 0) return { kind: 'none' };
  if (ids.length > 1) return ambiguous(ids);
  const id = ids[0]!;
  return { kind: 'country', id, via: markers.some((m) => m.c.id === id) ? 'marker' : 'tolerance' };
}

/** Box around the pointer and the competing markers, padded by the touch radius (map units). */
function focusBox(p: Point, anchors: readonly Point[], pad: number): BBox {
  const xs = [p[0], ...anchors.map((a) => a[0])];
  const ys = [p[1], ...anchors.map((a) => a[1])];
  return [
    Math.min(...xs) - pad,
    Math.min(...ys) - pad,
    Math.max(...xs) + pad,
    Math.max(...ys) + pad,
  ];
}

/**
 * Contextual zoom for an ambiguous hit: centre `focus` and enlarge it to half the viewport's
 * shorter side (at least 2×), so the candidates separate. `null` when the camera is already at
 * its maximum zoom: zooming cannot help and the UI should offer the candidates instead.
 */
export function zoomToFocus(
  camera: Camera,
  focus: BBox,
  limits: CameraLimits,
  viewport: Viewport,
): Camera | null {
  if (camera.k >= limits.maxK * 0.999) return null;
  const [minX, minY, maxX, maxY] = focus;
  const size = Math.max(maxX - minX, maxY - minY, 1e-9);
  const wanted = Math.max(camera.k * 2, (Math.min(viewport.width, viewport.height) * 0.5) / size);
  const k = Math.min(limits.maxK, wanted);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return clampCamera(
    { k, x: viewport.width / 2 - cx * k, y: viewport.height / 2 - cy * k },
    limits,
    viewport,
  );
}
