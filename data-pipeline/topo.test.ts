import { describe, expect, it } from 'vitest';
import type { Polygon } from '../src/core/geo/types.ts';
import { arcIndex, maxVertexDeviation, ringAreaFromArcs, topologyRings } from './topo.ts';

// Two arcs sharing endpoints; together they bound the square 0..10.
const arcs = [
  [
    [0, 0],
    [10, 0],
    [10, 10],
  ],
  [
    [0, 0],
    [0, 10],
    [10, 10],
  ],
];

describe('ringAreaFromArcs', () => {
  it('follows arc direction (~i means reversed), as topojson encodes rings', () => {
    expect(ringAreaFromArcs(arcs, [0, ~1])).toBe(100);
    expect(ringAreaFromArcs(arcs, [1, ~0])).toBe(100);
  });
});

describe('topologyRings / arcIndex', () => {
  it('lists signed arc references per ring for polygons and multipolygons', () => {
    expect(topologyRings({ type: 'Polygon', arcs: [[0, ~1]] })).toEqual([[0, ~1]]);
    expect(topologyRings({ type: 'MultiPolygon', arcs: [[[0]], [[~1], [2]]] })).toEqual([
      [0],
      [~1],
      [2],
    ]);
  });

  it('maps a signed reference to its absolute arc index', () => {
    expect(arcIndex(3)).toBe(3);
    expect(arcIndex(~3)).toBe(3);
  });
});

describe('maxVertexDeviation', () => {
  const square: Polygon = [
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
  ];

  it('is the farthest distance from an original vertex to the simplified boundary', () => {
    const bumped: Polygon = [
      [
        [0, 0],
        [5, -2],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
    ];
    expect(maxVertexDeviation([bumped], [square])).toBe(2);
  });

  it('is 0 when nothing changed', () => {
    expect(maxVertexDeviation([square], [square])).toBe(0);
  });
});
