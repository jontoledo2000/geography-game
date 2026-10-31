import { describe, expect, it } from 'vitest';
import { ringArea } from '../src/core/geo/geometry.ts';
import type { Ring } from '../src/core/geo/types.ts';
import { cleanRing, ringsToPolygons } from './rings.ts';

const outer: Ring = [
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
const island: Ring = [
  [20, 0],
  [22, 0],
  [22, 2],
  [20, 2],
];

describe('cleanRing', () => {
  it('rounds, drops the closing duplicate and consecutive duplicates', () => {
    expect(
      cleanRing(
        [
          [0, 0],
          [1.00004, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
        3,
      ),
    ).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
    ]);
  });

  it('returns null for degenerate rings', () => {
    expect(
      cleanRing(
        [
          [0, 0],
          [1, 1],
          [0, 0],
        ],
        3,
      ),
    ).toBeNull();
  });
});

describe('ringsToPolygons', () => {
  it('assigns holes to their containing exterior and keeps islands separate', () => {
    const polygons = ringsToPolygons([island, hole, outer]);
    expect(polygons).toHaveLength(2);
    const withHole = polygons.find((p) => p.length === 2)!;
    expect(withHole[0]).toEqual(outer);
    expect(ringArea(withHole[1]!)).toBeLessThan(0);
  });

  it('turns an orphan hole (negative ring with no container) into an exterior', () => {
    const polygons = ringsToPolygons([[...island].reverse()]);
    expect(polygons).toHaveLength(1);
    expect(ringArea(polygons[0]![0]!)).toBeGreaterThan(0);
  });

  it('assigns a hole to the smallest containing exterior', () => {
    const big: Ring = [
      [-10, -10],
      [30, -10],
      [30, 30],
      [-10, 30],
    ];
    const lakeIsland = ringsToPolygons([big, outer, hole]);
    // `outer` is positive (island inside `big` is unusual but legal); hole goes to `outer`.
    const owner = lakeIsland.find((p) => p[0] === outer)!;
    expect(owner).toHaveLength(2);
  });
});
