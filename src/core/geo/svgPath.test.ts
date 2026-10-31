import { describe, expect, it } from 'vitest';
import { polygonsToSvgPath } from './svgPath.ts';
import type { Polygon } from './types.ts';

const square: Polygon = [
  [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
];

describe('polygonsToSvgPath', () => {
  it('serializes a single ring', () => {
    expect(polygonsToSvgPath([square])).toBe('M0,0L10,0L10,10L0,10Z');
  });

  it('serializes holes and multiple polygons into one path (evenodd)', () => {
    const withHole: Polygon = [
      square[0]!,
      [
        [4, 4],
        [4, 6],
        [6, 6],
      ],
    ];
    const island: Polygon = [
      [
        [20, 0],
        [21.5, 0],
        [21, 1.25],
      ],
    ];
    expect(polygonsToSvgPath([withHole, island])).toBe(
      'M0,0L10,0L10,10L0,10ZM4,4L4,6L6,6ZM20,0L21.5,0L21,1.25Z',
    );
  });

  it('returns an empty string for empty geometry', () => {
    expect(polygonsToSvgPath([])).toBe('');
  });
});
