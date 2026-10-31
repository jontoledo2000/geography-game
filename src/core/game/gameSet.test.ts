import { describe, expect, it } from 'vitest';
import type { CountryShape, MapDataset } from '../geo/types.ts';
import { resolveGameSet, type GameSet } from './gameSet.ts';

function shape(id: string): CountryShape {
  return {
    id,
    name: id,
    status: 'sovereign',
    sourceIds: [id],
    polygons: [
      [
        [
          [0, 0],
          [1, 0],
          [1, 1],
        ],
      ],
    ],
    bbox: [0, 0, 1, 1],
    labelPoint: [0.6, 0.3],
    areaKm2: 1,
  };
}

const dataset = { countries: ['AAA', 'BBB', 'CCC'].map(shape) } as Pick<MapDataset, 'countries'>;

function set(countryIds: string[]): GameSet {
  return { id: 'test', name: 'Test', region: 'europe', criteria: 'test', countryIds };
}

describe('resolveGameSet', () => {
  it('returns the shapes in the order declared by the set', () => {
    expect(resolveGameSet(set(['CCC', 'AAA']), dataset).map((c) => c.id)).toEqual(['CCC', 'AAA']);
  });

  it('throws when an id is missing from the dataset', () => {
    expect(() => resolveGameSet(set(['AAA', 'ZZZ']), dataset)).toThrow(/ZZZ/);
  });

  it('throws on duplicated ids', () => {
    expect(() => resolveGameSet(set(['AAA', 'AAA']), dataset)).toThrow(/AAA/);
  });
});
