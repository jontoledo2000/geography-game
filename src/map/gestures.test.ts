import { describe, expect, it } from 'vitest';
import type { Camera, CameraLimits, Viewport } from '../core/camera/camera.ts';
import { IDLE_GESTURE, TAP_SLOP_PX, pointerDown, pointerMove, pointerUp } from './gestures.ts';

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

describe('cancel', () => {
  it('IDLE_GESTURE has no pointers, so a cancelled gesture leaves nothing stuck', () => {
    const s = pointerDown(IDLE_GESTURE, 1, [100, 100], c0);
    expect(s.pointers.size).toBe(1);
    // pointercancel resets to IDLE_GESTURE: later moves of that pointer are ignored.
    expect(pointerMove(IDLE_GESTURE, 1, [300, 300], limits, vp).camera).toBeNull();
  });
});
