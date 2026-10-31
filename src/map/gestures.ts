import {
  panBy,
  pinch,
  type Camera,
  type CameraLimits,
  type Viewport,
} from '../core/camera/camera.ts';
import type { Point } from '../core/geo/types.ts';

/**
 * Pointer gesture tracking, independent of the DOM so it can be unit-tested.
 * Every change in the number of pointers re-anchors the gesture at the current camera: lifting
 * one finger of a pinch continues as a pan from where the map is, without jumping.
 */
export interface GestureState {
  readonly pointers: ReadonlyMap<number, Point>;
  /** Camera and pointer positions when the current pointer set started. */
  readonly anchorCamera: Camera;
  readonly anchor: ReadonlyMap<number, Point>;
  /** Where a potential tap started; null once the gesture moved or used two pointers. */
  readonly tapStart: Point | null;
}

/** Movement (CSS px) under which a press still counts as a tap rather than a drag. */
export const TAP_SLOP_PX = 6;

export const IDLE_GESTURE: GestureState = {
  pointers: new Map(),
  anchorCamera: { k: 1, x: 0, y: 0 },
  anchor: new Map(),
  tapStart: null,
};

export function pointerDown(s: GestureState, id: number, p: Point, camera: Camera): GestureState {
  const pointers = new Map(s.pointers).set(id, p);
  return {
    pointers,
    anchorCamera: camera,
    anchor: new Map(pointers),
    tapStart: pointers.size === 1 ? p : null,
  };
}

export function pointerMove(
  s: GestureState,
  id: number,
  p: Point,
  limits: CameraLimits,
  viewport: Viewport,
): { state: GestureState; camera: Camera | null } {
  if (!s.pointers.has(id)) return { state: s, camera: null };
  const pointers = new Map(s.pointers).set(id, p);
  let tapStart = s.tapStart;
  if (tapStart && Math.hypot(p[0] - tapStart[0], p[1] - tapStart[1]) < TAP_SLOP_PX) {
    return { state: { ...s, pointers }, camera: null };
  }
  tapStart = null;
  const state: GestureState = { ...s, pointers, tapStart };

  const ids = [...s.anchor.keys()].filter((i) => pointers.has(i)).slice(0, 2);
  const [a, b] = ids;
  if (a === undefined) return { state, camera: null };
  if (b === undefined) {
    const from = s.anchor.get(a)!;
    const to = pointers.get(a)!;
    return {
      state,
      camera: panBy(s.anchorCamera, to[0] - from[0], to[1] - from[1], limits, viewport),
    };
  }
  return {
    state,
    camera: pinch(
      s.anchorCamera,
      [s.anchor.get(a)!, s.anchor.get(b)!],
      [pointers.get(a)!, pointers.get(b)!],
      limits,
      viewport,
    ),
  };
}

/** `camera` is the current camera, used to re-anchor the pointers that remain down. */
export function pointerUp(
  s: GestureState,
  id: number,
  camera: Camera,
): { state: GestureState; tap: Point | null } {
  if (!s.pointers.has(id)) return { state: s, tap: null };
  const pointers = new Map(s.pointers);
  pointers.delete(id);
  if (pointers.size === 0) return { state: IDLE_GESTURE, tap: s.tapStart };
  return {
    state: { pointers, anchorCamera: camera, anchor: new Map(pointers), tapStart: null },
    tap: null,
  };
}

/**
 * The system took a pointer away (pointercancel, lost capture). It never produces a tap; the
 * remaining pointers, if any, continue from the current camera.
 */
export function pointerCancel(s: GestureState, id: number, camera: Camera): GestureState {
  if (!s.pointers.has(id)) return s;
  const pointers = new Map(s.pointers);
  pointers.delete(id);
  if (pointers.size === 0) return IDLE_GESTURE;
  return { pointers, anchorCamera: camera, anchor: new Map(pointers), tapStart: null };
}

/**
 * The camera changed outside the gesture (wheel, animation, resize): continue the gesture from
 * it instead of overwriting it on the next move. A pending tap stays pending.
 */
export function reanchor(s: GestureState, camera: Camera): GestureState {
  if (s.pointers.size === 0) return s;
  return { ...s, anchorCamera: camera, anchor: new Map(s.pointers) };
}
