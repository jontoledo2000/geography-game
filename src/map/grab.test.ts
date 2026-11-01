import { describe, expect, it } from 'vitest';
import { limitsFor, mapToScreen, panBy, zoomAt, type Camera } from '../core/camera/camera.ts';
import type { Point } from '../core/geo/types.ts';
import {
  grabDown,
  grabHandoff,
  grabMove,
  grabOffset,
  grabRelease,
  IDLE_GRAB,
  type GrabState,
} from './grab.ts';

const cam: Camera = { k: 2, x: 10, y: 20 };
const start: Point = [5, 7];
const down = (screen: Point = [100, 100], c: Camera = cam) => grabDown(1, screen, c, start);
const viewport = { width: 800, height: 600 };
const limits = limitsFor([0, 0, 1000, 850], viewport);

describe('grab: threshold', () => {
  it('stays pending (piece not moved) under the tap slop', () => {
    const s = grabMove(down(), 1, [105, 100]);
    expect(s.kind).toBe('pending');
    expect(grabOffset(s, cam, 0)).toEqual(start);
  });

  it('starts dragging past the slop and follows the pointer in map units', () => {
    const s = grabMove(down(), 1, [107, 100]);
    expect(s.kind).toBe('dragging');
    const moved = grabMove(s, 1, [200, 100]);
    expect(grabOffset(moved, cam, 0)).toEqual([start[0] + 50, start[1]]);
  });

  it('ignores other pointers', () => {
    const s = down();
    expect(grabMove(s, 2, [300, 300])).toBe(s);
    expect(grabRelease(s, 2)).toEqual({ state: s, moved: false });
  });

  it('idle has no offset', () => {
    expect(grabOffset(IDLE_GRAB, cam, 0)).toBeNull();
  });
});

describe('grab: stability', () => {
  it('has no drift: many small moves back to the start give the start offset exactly', () => {
    let s: GrabState = grabMove(down(), 1, [130, 100]);
    for (let i = 0; i < 50; i++) s = grabMove(s, 1, [100 + Math.sin(i) * 37.3, 100 + i * 0.731]);
    s = grabMove(s, 1, [100, 100]);
    expect(grabOffset(s, cam, 0)).toEqual(start);
  });

  it('zooming around a still pointer keeps the piece under it', () => {
    const s = grabMove(down(), 1, [180, 140]);
    const before = grabOffset(s, cam, 0)!;
    const zoomed = zoomAt(cam, 3.7, [180, 140], limits, viewport);
    const after = grabOffset(s, zoomed, 0)!;
    // The grabbed map point (start grab point + offset change) stays under the pointer.
    // grabMap = screenToMap(cam, [100, 100]) = (45, 40).
    const grabbedNow: Point = [45 + (after[0] - start[0]), 40 + (after[1] - start[1])];
    expect(mapToScreen(zoomed, grabbedNow)[0]).toBeCloseTo(180, 9);
    expect(mapToScreen(zoomed, grabbedNow)[1]).toBeCloseTo(140, 9);
    // Zooming around the pointer keeps its map point fixed, so the offset itself is unchanged.
    expect(after[0]).toBeCloseTo(before[0], 9);
    expect(after[1]).toBeCloseTo(before[1], 9);
  });

  it('panning under a still pointer moves the piece with the pointer, not with the map', () => {
    const s = grabMove(down(), 1, [180, 140]);
    const panned = panBy(cam, 30, 0, limits, viewport);
    const dx = (panned.x - cam.x) / cam.k;
    expect(grabOffset(s, panned, 0)![0]).toBeCloseTo(grabOffset(s, cam, 0)![0] - dx, 9);
  });
});

describe('grab: lift', () => {
  it('lifts by liftPx on screen whatever the zoom', () => {
    const s = grabMove(down(), 1, [180, 140]);
    for (const k of [1, 4]) {
      const c = { ...cam, k };
      const flat = grabOffset(s, c, 0)!;
      const lifted = grabOffset(s, c, 48)!;
      expect(lifted[0]).toBe(flat[0]);
      expect((flat[1] - lifted[1]) * k).toBeCloseTo(48, 9);
    }
  });

  it('does not lift while pending', () => {
    expect(grabOffset(down(), cam, 48)).toEqual(start);
  });
});

describe('grab: end', () => {
  it('release reports whether it was a drag', () => {
    expect(grabRelease(down(), 1)).toEqual({ state: IDLE_GRAB, moved: false });
    expect(grabRelease(grabMove(down(), 1, [150, 100]), 1)).toEqual({
      state: IDLE_GRAB,
      moved: true,
    });
  });

  it('handoff (second finger) returns the grabbing pointer at its last position, from pending or dragging', () => {
    expect(grabHandoff(down([100, 100]))).toEqual({
      state: IDLE_GRAB,
      pointer: { id: 1, screen: [100, 100] },
    });
    expect(grabHandoff(grabMove(down(), 1, [150, 120]))).toEqual({
      state: IDLE_GRAB,
      pointer: { id: 1, screen: [150, 120] },
    });
    expect(grabHandoff(IDLE_GRAB)).toEqual({ state: IDLE_GRAB, pointer: null });
  });
});
