import { describe, expect, it } from 'vitest';
import {
  bboxOf,
  distanceToPolygon,
  pointInPolygon,
  pointToSegmentDistance,
  polygonArea,
  ringArea,
} from './geometry.ts';
import type { Polygon, Ring } from './types.ts';

// Map coordinates: y grows downwards (screen-like). "Exterior" rings are
// positive by our shoelace convention; see ringArea.
const square: Ring = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];
const hole: Ring = [
  [4, 4],
  [4, 6],
  [6, 6],
  [6, 4],
];
const squareWithHole: Polygon = [square, hole];
const islandA: Polygon = [square];
const islandB: Polygon = [
  [
    [20, 0],
    [30, 0],
    [30, 10],
    [20, 10],
  ],
];

describe('ringArea', () => {
  it('is positive for exterior winding and negative for the reverse', () => {
    expect(ringArea(square)).toBe(100);
    expect(ringArea([...square].reverse())).toBe(-100);
  });
});

describe('polygonArea', () => {
  it('subtracts holes regardless of their winding', () => {
    expect(polygonArea(squareWithHole)).toBe(96);
    expect(polygonArea([square, [...hole].reverse()])).toBe(96);
  });
});

describe('pointInPolygon', () => {
  it('detects points inside the exterior ring', () => {
    expect(pointInPolygon([2, 2], squareWithHole)).toBe(true);
  });

  it('excludes points inside a hole (enclave)', () => {
    expect(pointInPolygon([5, 5], squareWithHole)).toBe(false);
  });

  it('excludes points outside', () => {
    expect(pointInPolygon([11, 5], squareWithHole)).toBe(false);
    expect(pointInPolygon([-1, -1], squareWithHole)).toBe(false);
  });

  it('is stable on vertices and edges', () => {
    for (const p of [
      [0, 0],
      [10, 5],
      [5, 0],
    ] as const) {
      const r = pointInPolygon(p, squareWithHole);
      expect(typeof r).toBe('boolean');
      expect(pointInPolygon(p, squareWithHole)).toBe(r);
    }
  });
});

describe('pointToSegmentDistance', () => {
  it('measures perpendicular distance inside the segment span', () => {
    expect(pointToSegmentDistance([5, 3], [0, 0], [10, 0])).toBe(3);
  });

  it('measures distance to the nearest endpoint outside the span', () => {
    expect(pointToSegmentDistance([13, 4], [0, 0], [10, 0])).toBe(5);
  });

  it('handles degenerate segments', () => {
    expect(pointToSegmentDistance([3, 4], [0, 0], [0, 0])).toBe(5);
  });
});

describe('distanceToPolygon', () => {
  it('is 0 inside', () => {
    expect(distanceToPolygon([2, 2], squareWithHole)).toBe(0);
  });

  it('measures to the exterior ring from outside', () => {
    expect(distanceToPolygon([12, 5], squareWithHole)).toBe(2);
  });

  it('measures to the hole boundary from inside the hole', () => {
    expect(distanceToPolygon([5, 5], squareWithHole)).toBe(1);
  });
});

describe('bboxOf', () => {
  it('covers every polygon of a multipolygon', () => {
    expect(bboxOf([islandA, islandB])).toEqual([0, 0, 30, 10]);
  });

  it('throws on empty geometry', () => {
    expect(() => bboxOf([])).toThrow();
  });
});
