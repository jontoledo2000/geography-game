import { describe, expect, it } from 'vitest';
import type { Camera, CameraLimits, Viewport } from '../core/camera/camera.ts';
import {
  IDLE_GESTURE,
  TAP_SLOP_PX,
  pointerCancel,
  pointerDown,
  pointerMove,
  pointerUp,
  reanchor,
} from './gestures.ts';

// Huge bounds so clamping never interferes with the gesture arithmetic.
const limits: CameraLimits = { bounds: [-1e6, -1e6, 1e6, 1e6], minK: 0.01, maxK: 100 };
const vp: Viewport = { width: 800, height: 600 };
const c0: Camera = { k: 1, x: 0, y: 0 };

describe('single pointer', () => {
  it('is a tap when it moves less than the slop, and does not move the camera', () => {
    let s = pointerDown(IDLE_GESTURE, 1, [100, 100], c0);
    const moved = pointerMove(s, 1, [100 + TAP_SLOP_PX - 1, 100], limits, vp);
    expect(moved.camera).toBeNull();
    s = moved.state;
    const up = pointerUp(s, 1, c0);
    expect(up.tap).toEqual([100, 100]);
    expect(up.state.pointers.size).toBe(0);
  });

  it('pans once it moves beyond the slop, keeping the map under the pointer, and is not a tap', () => {
    let s = pointerDown(IDLE_GESTURE, 1, [100, 100], c0);
    const r = pointerMove(s, 1, [150, 80], limits, vp);
    expect(r.camera).toEqual({ k: 1, x: 50, y: -20 });
    s = r.state;
    // Coming back near the start does not turn the drag into a tap.
    s = pointerMove(s, 1, [101, 100], limits, vp).state;
    expect(pointerUp(s, 1, r.camera!).tap).toBeNull();
  });

  it('ignores moves of pointers that are not down (mouse hover)', () => {
    expect(pointerMove(IDLE_GESTURE, 7, [10, 10], limits, vp).camera).toBeNull();
  });
});

describe('two pointers', () => {
  const down2 = () => {
    let s = pointerDown(IDLE_GESTURE, 1, [300, 300], c0);
    s = pointerDown(s, 2, [500, 300], c0);
    return s;
  };

  it('pinches: doubling the finger distance doubles k around the midpoint', () => {
    const s = down2();
    const r1 = pointerMove(s, 1, [200, 300], limits, vp);
    const r2 = pointerMove(r1.state, 2, [600, 300], limits, vp);
    expect(r2.camera!.k).toBeCloseTo(2);
    // Midpoint (400, 300) stays on map point (400, 300).
    expect(r2.camera!.x + 400 * r2.camera!.k).toBeCloseTo(400);
  });

  it('is never a tap', () => {
    let s = down2();
    s = pointerUp(s, 2, c0).state;
    expect(pointerUp(s, 1, c0).tap).toBeNull();
  });

  it('continues as a pan without a jump when one finger lifts', () => {
    let s = down2();
    const pinched = pointerMove(
      pointerMove(s, 1, [200, 300], limits, vp).state,
      2,
      [600, 300],
      limits,
      vp,
    );
    s = pointerUp(pinched.state, 2, pinched.camera!).state;
    // Remaining finger has not moved yet: the camera must not change.
    const still = pointerMove(s, 1, [200, 300], limits, vp);
    expect(still.camera).toEqual(pinched.camera);
    // Then it pans from there.
    const panned = pointerMove(still.state, 1, [230, 310], limits, vp);
    expect(panned.camera!.x).toBeCloseTo(pinched.camera!.x + 30);
    expect(panned.camera!.y).toBeCloseTo(pinched.camera!.y + 10);
    expect(panned.camera!.k).toBeCloseTo(pinched.camera!.k);
  });
});

describe('pointerCancel', () => {
  it('drops a cancelled single pointer: no tap, and its later moves are ignored', () => {
    let s = pointerDown(IDLE_GESTURE, 1, [100, 100], c0);
    s = pointerCancel(s, 1, c0);
    expect(s.pointers.size).toBe(0);
    expect(pointerMove(s, 1, [300, 300], limits, vp).camera).toBeNull();
    expect(pointerUp(s, 1, c0).tap).toBeNull();
  });

  it('keeps the other finger of a pinch panning from the current camera', () => {
    let s = pointerDown(IDLE_GESTURE, 1, [300, 300], c0);
    s = pointerDown(s, 2, [500, 300], c0);
    const pinched = pointerMove(s, 2, [700, 300], limits, vp);
    s = pointerCancel(pinched.state, 2, pinched.camera!);
    expect(s.pointers.size).toBe(1);
    const panned = pointerMove(s, 1, [310, 300], limits, vp);
    expect(panned.camera!.k).toBeCloseTo(pinched.camera!.k);
    expect(panned.camera!.x).toBeCloseTo(pinched.camera!.x + 10);
    expect(pointerUp(panned.state, 1, panned.camera!).tap).toBeNull();
  });
});

describe('reanchor', () => {
  it('continues a drag from a camera changed outside the gesture (wheel, animation, resize)', () => {
    let s = pointerDown(IDLE_GESTURE, 1, [100, 100], c0);
    s = pointerMove(s, 1, [150, 100], limits, vp).state;
    const zoomed: Camera = { k: 3, x: -200, y: -100 };
    s = reanchor(s, zoomed);
    // The pointer has not moved since the zoom: the camera keeps the zoom.
    const still = pointerMove(s, 1, [150, 100], limits, vp);
    expect(still.camera).toEqual(zoomed);
    const moved = pointerMove(still.state, 1, [170, 100], limits, vp);
    expect(moved.camera).toEqual({ k: 3, x: -180, y: -100 });
  });

  it('keeps a pending tap pending', () => {
    let s = pointerDown(IDLE_GESTURE, 1, [100, 100], c0);
    s = reanchor(s, { k: 2, x: 0, y: 0 });
    expect(pointerUp(s, 1, c0).tap).toEqual([100, 100]);
  });

  it('is a no-op without pointers', () => {
    expect(reanchor(IDLE_GESTURE, { k: 2, x: 0, y: 0 })).toBe(IDLE_GESTURE);
  });
});
