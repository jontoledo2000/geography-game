import { screenToMap, type Camera } from '../core/camera/camera.ts';
import type { Point } from '../core/geo/types.ts';
import { TAP_SLOP_PX } from './gestures.ts';

/**
 * Dragging one object (Place's piece) with one pointer, independent of the DOM. The object's
 * position is an `offset` in map units. It is always computed from the start of the drag (no
 * accumulated increments, no drift) and from the current camera, so wheel zoom or auto-pan in
 * the middle of a drag keep the object under the pointer.
 */
export type GrabState =
  | { readonly kind: 'idle' }
  | {
      readonly kind: 'pending' | 'dragging';
      readonly pointerId: number;
      readonly startScreen: Point;
      readonly lastScreen: Point;
      /** Map point under the pointer when the grab started. */
      readonly grabMap: Point;
      /** Object offset when the grab started. */
      readonly startOffset: Point;
    };

export const IDLE_GRAB: GrabState = { kind: 'idle' };

/** A press on the object: nothing moves until the pointer passes the tap slop. */
export function grabDown(
  pointerId: number,
  screen: Point,
  camera: Camera,
  startOffset: Point,
): GrabState {
  return {
    kind: 'pending',
    pointerId,
    startScreen: screen,
    lastScreen: screen,
    grabMap: screenToMap(camera, screen),
    startOffset,
  };
}

export function grabMove(s: GrabState, pointerId: number, screen: Point): GrabState {
  if (s.kind === 'idle' || s.pointerId !== pointerId) return s;
  const passed =
    s.kind === 'dragging' ||
    Math.hypot(screen[0] - s.startScreen[0], screen[1] - s.startScreen[1]) >= TAP_SLOP_PX;
  return { ...s, kind: passed ? 'dragging' : 'pending', lastScreen: screen };
}

/**
 * Object offset for the current camera: `startOffset + (pointer now − grab point) + lift`.
 * `liftPx` (screen pixels, upwards) is part of the offset, so what is drawn is what is validated.
 * Pending: the object has not moved. Idle: null.
 */
export function grabOffset(s: GrabState, camera: Camera, liftPx: number): Point | null {
  if (s.kind === 'idle') return null;
  if (s.kind === 'pending') return s.startOffset;
  const [mx, my] = screenToMap(camera, s.lastScreen);
  return [
    s.startOffset[0] + (mx - s.grabMap[0]),
    s.startOffset[1] + (my - s.grabMap[1]) - liftPx / camera.k,
  ];
}

/** The grabbing pointer went up. `moved`: it was a drag (not a press within the slop). */
export function grabRelease(
  s: GrabState,
  pointerId: number,
): { readonly state: GrabState; readonly moved: boolean } {
  if (s.kind === 'idle' || s.pointerId !== pointerId) return { state: s, moved: false };
  return { state: IDLE_GRAB, moved: s.kind === 'dragging' };
}

/**
 * A second pointer arrived: the drag ends where the object is and the grabbing pointer, at its
 * last position, joins the new one in a map pinch.
 */
export function grabHandoff(s: GrabState): {
  readonly state: GrabState;
  readonly pointer: { readonly id: number; readonly screen: Point } | null;
} {
  if (s.kind === 'idle') return { state: IDLE_GRAB, pointer: null };
  return { state: IDLE_GRAB, pointer: { id: s.pointerId, screen: s.lastScreen } };
}
