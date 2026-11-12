import { describe, expect, it } from 'vitest';
import type { BBox, Point } from '../geo/types.ts';
import {
  clampCamera,
  fitBounds,
  frameBounds,
  limitsFor,
  mapToScreen,
  panBy,
  interpolateCamera,
  pinch,
  resizeCamera,
  screenToMap,
  zoomAt,
  type Camera,
  type Viewport,
} from './camera.ts';

const bounds: BBox = [0, 0, 1000, 850];
const desktop: Viewport = { width: 1200, height: 800 };
const phone: Viewport = { width: 390, height: 844 };
const limits = limitsFor(bounds, desktop, 32);

const expectPointClose = (actual: Point, expected: Point, digits = 6) => {
  expect(actual[0]).toBeCloseTo(expected[0], digits);
  expect(actual[1]).toBeCloseTo(expected[1], digits);
};

/** Screen rectangle covered by `bounds` under camera `c`. */
const screenBounds = (c: Camera, b: BBox = bounds) => {
  const [x0, y0] = mapToScreen(c, [b[0], b[1]]);
  const [x1, y1] = mapToScreen(c, [b[2], b[3]]);
  return { x0, y0, x1, y1 };
};

/** True when the camera never shows anything outside `bounds` on an axis bigger than the viewport. */
const respectsBounds = (c: Camera, vp: Viewport) => {
  const s = screenBounds(c);
  const eps = 1e-6;
  const axisOk = (lo: number, hi: number, size: number) =>
    hi - lo <= size + eps
      ? Math.abs(lo + hi - size) < 1e-6 // smaller than viewport: centred
      : lo <= eps && hi >= size - eps; // bigger: covers the whole viewport
  return axisOk(s.x0, s.x1, vp.width) && axisOk(s.y0, s.y1, vp.height);
};

describe('screenToMap / mapToScreen', () => {
  it('round-trips for several cameras', () => {
    const cameras: Camera[] = [
      { x: 0, y: 0, k: 1 },
      { x: -350, y: 120, k: 2.5 },
      { x: 17.3, y: -900.2, k: 0.37 },
    ];
    for (const c of cameras) {
      for (const p of [
        [0, 0],
        [512.25, 300.5],
        [-10, 1200],
      ] as const) {
        expectPointClose(screenToMap(c, mapToScreen(c, p)), p);
      }
    }
  });

  it('maps with screen = map·k + (x, y)', () => {
    expect(mapToScreen({ x: 10, y: 20, k: 2 }, [3, 4])).toEqual([16, 28]);
  });
});

describe('fitBounds', () => {
  it('fits and centres the bounds inside the padded viewport', () => {
    const c = fitBounds([100, 100, 300, 200], { width: 500, height: 500 }, 50);
    expect(c.k).toBeCloseTo(2); // limited by width: 400 px / 200 units
    const s = screenBounds(c, [100, 100, 300, 200]);
    expect(s.x0).toBeCloseTo(50);
    expect(s.x1).toBeCloseTo(450);
    expect((s.y0 + s.y1) / 2).toBeCloseTo(250);
  });
});

describe('limitsFor', () => {
  it('derives minK from fitting the bounds and maxK from maxZoom', () => {
    expect(limits.minK).toBeCloseTo(fitBounds(bounds, desktop, 0).k);
    expect(limits.maxK).toBeCloseTo(limits.minK * 32);
    expect(limits.bounds).toEqual(bounds);
  });
});

/** Camera zoomed in `zoom` times around the centre of the bounds, far from every edge. */
const centred = (zoom: number): Camera => {
  const k = limits.minK * zoom;
  return { k, x: (desktop.width - 1000 * k) / 2, y: (desktop.height - 850 * k) / 2 };
};

describe('zoomAt', () => {
  const start = centred(4);

  it('keeps the map point under the cursor fixed (wheel and trackpad factors)', () => {
    const anchor: Point = [640, 410];
    for (const f of [0.5, 0.98, 1.02, 2]) {
      const before = screenToMap(start, anchor);
      const after = zoomAt(start, f, anchor, limits, desktop);
      expect(after.k).toBeCloseTo(start.k * f);
      expectPointClose(mapToScreen(after, before), anchor);
    }
  });

  it('accumulates many small trackpad steps without drift', () => {
    const anchor: Point = [300, 500];
    const before = screenToMap(start, anchor);
    let c = start;
    for (let i = 0; i < 30; i++) c = zoomAt(c, 1.02, anchor, limits, desktop);
    for (let i = 0; i < 30; i++) c = zoomAt(c, 1 / 1.02, anchor, limits, desktop);
    expect(c.k).toBeCloseTo(start.k);
    expectPointClose(mapToScreen(c, before), anchor, 4);
  });

  it('never leaves [minK, maxK]', () => {
    let c = start;
    for (let i = 0; i < 50; i++) {
      c = zoomAt(c, 3, [600, 400], limits, desktop);
      expect(c.k).toBeLessThanOrEqual(limits.maxK);
    }
    expect(c.k).toBeCloseTo(limits.maxK);
    for (let i = 0; i < 50; i++) {
      c = zoomAt(c, 0.2, [600, 400], limits, desktop);
      expect(c.k).toBeGreaterThanOrEqual(limits.minK);
    }
    expect(c.k).toBeCloseTo(limits.minK);
    expect(respectsBounds(c, desktop)).toBe(true);
  });
});

describe('panBy', () => {
  it('moves the camera by the screen delta', () => {
    const c = clampCamera({ x: -2000, y: -1500, k: limits.minK * 4 }, limits, desktop);
    const moved = panBy(c, 30, -20, limits, desktop);
    expect(moved.x - c.x).toBeCloseTo(30);
    expect(moved.y - c.y).toBeCloseTo(-20);
    expect(moved.k).toBe(c.k);
  });

  it('stops at the edge of the bounds', () => {
    let c = clampCamera({ x: 0, y: 0, k: limits.minK * 4 }, limits, desktop);
    for (let i = 0; i < 100; i++) {
      c = panBy(c, 500, 500, limits, desktop);
      expect(respectsBounds(c, desktop)).toBe(true);
    }
    const s = screenBounds(c);
    expect(s.x0).toBeCloseTo(0);
    expect(s.y0).toBeCloseTo(0);
  });
});

describe('clampCamera', () => {
  it('centres the map on an axis where it is smaller than the viewport', () => {
    const c = clampCamera({ x: 999, y: -999, k: limits.minK }, limits, desktop);
    expect(respectsBounds(c, desktop)).toBe(true);
  });

  it('returns a valid camera after the viewport changes from 1200×800 to 390×844', () => {
    const before = clampCamera({ x: -1500, y: -1200, k: limits.minK * 3 }, limits, desktop);
    const phoneLimits = limitsFor(bounds, phone, 32);
    const after = clampCamera(before, phoneLimits, phone);
    expect(after.k).toBeGreaterThanOrEqual(phoneLimits.minK);
    expect(after.k).toBeLessThanOrEqual(phoneLimits.maxK);
    expect(respectsBounds(after, phone)).toBe(true);
  });

  it('is idempotent', () => {
    const c = clampCamera({ x: 123, y: -456, k: limits.minK * 2 }, limits, desktop);
    expect(clampCamera(c, limits, desktop)).toEqual(c);
  });
});

describe('pinch', () => {
  const start = centred(4);
  const from = [
    [500, 400],
    [700, 400],
  ] as const satisfies readonly [Point, Point];

  it('returns the start camera when the fingers do not move', () => {
    const c = pinch(start, from, from, limits, desktop);
    expect(c.k).toBeCloseTo(start.k, 9);
    expectPointClose([c.x, c.y], [start.x, start.y], 9);
  });

  it('doubles k when the finger distance doubles and keeps the midpoint fixed', () => {
    const to = [
      [400, 400],
      [800, 400],
    ] as const satisfies readonly [Point, Point];
    const anchor = screenToMap(start, [600, 400]);
    const c = pinch(start, from, to, limits, desktop);
    expect(c.k).toBeCloseTo(start.k * 2);
    expectPointClose(mapToScreen(c, anchor), [600, 400]);
  });

  it('pans with the midpoint when both fingers move together', () => {
    const to = [
      [530, 380],
      [730, 380],
    ] as const satisfies readonly [Point, Point];
    const anchor = screenToMap(start, [600, 400]);
    const c = pinch(start, from, to, limits, desktop);
    expect(c.k).toBeCloseTo(start.k);
    expectPointClose(mapToScreen(c, anchor), [630, 380]);
  });

  it('stays within limits', () => {
    const to = [
      [599, 400],
      [601, 400],
    ] as const satisfies readonly [Point, Point];
    const c = pinch(start, from, to, limits, desktop);
    expect(c.k).toBeCloseTo(limits.minK);
    expect(respectsBounds(c, desktop)).toBe(true);
  });
});

describe('resizeCamera', () => {
  it('keeps the map point at the centre and stays valid after rotating a phone', () => {
    const portrait: Viewport = { width: 390, height: 844 };
    const landscape: Viewport = { width: 844, height: 390 };
    const pLimits = limitsFor(bounds, portrait, 32);
    const lLimits = limitsFor(bounds, landscape, 32);
    const c = clampCamera(
      { k: pLimits.minK * 6, x: 195 - 500 * pLimits.minK * 6, y: 422 - 420 * pLimits.minK * 6 },
      pLimits,
      portrait,
    );
    const centre = screenToMap(c, [195, 422]);
    const r = resizeCamera(c, portrait, landscape, lLimits);
    expect(r.k).toBeCloseTo(c.k);
    expectPointClose(mapToScreen(r, centre), [422, 195]);
    expect(respectsBounds(r, landscape)).toBe(true);
  });
});

describe('interpolateCamera', () => {
  const a: Camera = { k: 1, x: 0, y: 0 };
  const b: Camera = { k: 8, x: -3000, y: -2000 };
  const vp: Viewport = { width: 800, height: 600 };

  it('starts at a and ends at b', () => {
    expect(interpolateCamera(a, b, 0, vp)).toEqual(a);
    const end = interpolateCamera(a, b, 1, vp);
    expect(end.k).toBeCloseTo(b.k);
    expect(end.x).toBeCloseTo(b.x);
    expect(end.y).toBeCloseTo(b.y);
  });

  it('interpolates zoom geometrically (constant perceived speed)', () => {
    expect(interpolateCamera(a, b, 0.5, vp).k).toBeCloseTo(Math.sqrt(8));
  });
});

describe('frameBounds', () => {
  const phoneLimits = limitsFor(bounds, phone, 32);

  it('centres small bounds and zooms at least to minK', () => {
    const tiny: BBox = [540.915, 673.018, 540.932, 673.037];
    const c = frameBounds(tiny, phone, phoneLimits, { paddingPx: 48, minK: 1.78 });
    expect(c.k).toBeGreaterThanOrEqual(1.78);
    expect(c.k).toBeLessThanOrEqual(phoneLimits.maxK);
    expectPointClose(mapToScreen(c, [540.9235, 673.0275]), [195, 422], 3);
  });

  it('fits large bounds at their own scale when no minK is given, and stays valid', () => {
    const large: BBox = [600, 50, 1000, 600];
    const c = frameBounds(large, phone, phoneLimits, { paddingPx: 48 });
    expect(c.k).toBeCloseTo(fitBounds(large, phone, 48).k);
    expect(clampCamera(c, phoneLimits, phone)).toEqual(c);
    expect(respectsBounds(c, phone)).toBe(true);
  });

  it('with a bottom inset, frames the bounds in the area above it', () => {
    // A sheet covers the lowest 200 px: the box is centred, and fits, in the 644 px above.
    const box: BBox = [700, 300, 760, 340];
    const insets = { top: 0, right: 0, bottom: 200, left: 0 };
    const c = frameBounds(box, phone, phoneLimits, { paddingPx: 48, insets });
    expectPointClose(mapToScreen(c, [730, 320]), [195, 322], 3);
    const [, y1] = mapToScreen(c, [760, 340]);
    expect(y1).toBeLessThanOrEqual(phone.height - 200);
    expect(c.k).toBeCloseTo(
      fitBounds(box, { width: phone.width, height: phone.height - 200 }, 48).k,
    );
  });

  it('near the edge of the map, zooms in further rather than leave the bounds under the inset', () => {
    // At its padded fit this box would sit under a 300 px sheet, and the camera may not pull the
    // map's bottom edge into view: it zooms in until the box lies above the sheet.
    const low: BBox = [470, 740, 530, 800];
    const insets = { top: 0, right: 0, bottom: 300, left: 0 };
    const plain = frameBounds(low, phone, phoneLimits, { paddingPx: 48 });
    expect(mapToScreen(plain, [530, 800])[1]).toBeGreaterThan(phone.height - 300);
    const c = frameBounds(low, phone, phoneLimits, { paddingPx: 48, insets });
    const [x0, y0] = mapToScreen(c, [low[0], low[1]]);
    const [x1, y1] = mapToScreen(c, [low[2], low[3]]);
    expect(clampCamera(c, phoneLimits, phone)).toEqual(c);
    expect(y0).toBeGreaterThanOrEqual(0);
    expect(y1).toBeLessThanOrEqual(phone.height - 300);
    expect(x0).toBeGreaterThanOrEqual(0);
    expect(x1).toBeLessThanOrEqual(phone.width);
  });

  it('when the bounds can never clear the inset, zooms in as far as they still fit', () => {
    // Tall and at the bottom edge: no zoom lifts it whole above a 300 px sheet. Centred at its
    // padded fit, 38 % shows; at the largest zoom that still fits the open area, half of it.
    const edge: BBox = [450, 650, 550, 840];
    const insets = { top: 0, right: 0, bottom: 300, left: 0 };
    const c = frameBounds(edge, phone, phoneLimits, { paddingPx: 48, insets });
    const [, y0] = mapToScreen(c, [edge[0], edge[1]]);
    const [, y1] = mapToScreen(c, [edge[2], edge[3]]);
    const visible = (Math.min(y1, phone.height - 300) - y0) / (y1 - y0);
    expect(visible).toBeGreaterThan(0.45);
    expect(y1 - y0).toBeLessThanOrEqual(phone.height - 300 + 1e-6);
    expect(clampCamera(c, phoneLimits, phone)).toEqual(c);
  });
});
