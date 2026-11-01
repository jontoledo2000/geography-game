import placeDoc from '../../../docs/geo/place-countries.md?raw';
import { describe, expect, it } from 'vitest';
import { europe } from '../../data/europe.ts';
import {
  europeExtended,
  europeM49,
  europeWithTranscontinental,
  GAME_SETS,
} from '../../data/gameSets.ts';
import { pieceOf } from '../geo/piece.ts';
import { parseSeed } from '../seed.ts';
import type { GameSet } from './gameSet.ts';
import {
  createPlaceGame,
  PLACE_EXCLUSIONS,
  PLACE_RULES,
  placeAnswerId,
  placeableIds,
} from './place.ts';
import { DEFAULT_PLACEMENT_TOLERANCE } from './placement.ts';

describe('PLACE_RULES', () => {
  it('holds the approved rules', () => {
    expect(PLACE_RULES).toEqual({
      version: 1,
      questionsPerGame: 10,
      maxAttempts: 3,
      pointsByAttempt: [100, 60, 30],
      autoAdvanceMs: 1200,
      tolerance: DEFAULT_PLACEMENT_TOLERANCE,
      piecePolicy: { kind: 'main-cluster', maxGapKm: 400 },
    });
  });

  it('answer ids are unique per attempt, never country ids', () => {
    expect(placeAnswerId(1)).toBe('drop-1');
    expect(placeAnswerId(2)).not.toBe(placeAnswerId(1));
  });
});

describe('eligibility', () => {
  it('excludes exactly the approved list, with reasons', () => {
    expect(PLACE_EXCLUSIONS).toEqual({
      RUS: 'clipped',
      KAZ: 'clipped',
      VAT: 'impractical',
      MCO: 'impractical',
      SMR: 'impractical',
    });
  });

  it('counts per game set', () => {
    expect(placeableIds(europeM49, europe)).toHaveLength(40);
    expect(placeableIds(europeExtended, europe)).toHaveLength(42);
    expect(placeableIds(europeWithTranscontinental, europe)).toHaveLength(46);
  });

  it('small but practicable countries stay in', () => {
    const ids = placeableIds(europeExtended, europe);
    for (const id of ['LIE', 'AND', 'MLT', 'LUX']) expect(ids).toContain(id);
  });

  it('keeps the game set order and never touches the dataset', () => {
    const ids = placeableIds(europeExtended, europe);
    expect(ids).toEqual(europeExtended.countryIds.filter((id) => !(id in PLACE_EXCLUSIONS)));
    expect(europe.countries.some((c) => c.id === 'VAT')).toBe(true);
  });

  it('clipped exclusions touch the coverage edge and no eligible country does', () => {
    const touches = (id: string) => {
      const [x0, y0, x1, y1] = europe.countries.find((c) => c.id === id)!.bbox;
      const e = 1e-6;
      return x0 <= e || y0 <= e || x1 >= europe.width - e || y1 >= europe.height - e;
    };
    for (const [id, reason] of Object.entries(PLACE_EXCLUSIONS)) {
      if (reason === 'clipped') expect(touches(id), id).toBe(true);
    }
    for (const id of placeableIds(europeWithTranscontinental, europe)) {
      expect(touches(id), id).toBe(false);
    }
  });
});

describe('createPlaceGame', () => {
  it.each(GAME_SETS.flatMap((s) => [1, 2, 999].map((seed) => [s.id, s, seed] as const)))(
    '%s seed %i: 10 distinct placeable questions, reproducible',
    (_, set: GameSet, seed) => {
      const a = createPlaceGame(set, europe, seed);
      expect(a.questions).toHaveLength(10);
      expect(new Set(a.questions).size).toBe(10);
      const ids = placeableIds(set, europe);
      for (const q of a.questions) expect(ids).toContain(q);
      expect(createPlaceGame(set, europe, seed).questions).toEqual(a.questions);
    },
  );

  it('a reference seed keeps producing the same game (bump version if this changes)', () => {
    expect(createPlaceGame(europeExtended, europe, parseSeed('1x9k2q')!).questions).toEqual(
      REFERENCE_GAME,
    );
  });

  it('rejects a set with too few placeable countries', () => {
    const tiny: GameSet = { ...europeExtended, id: 'tiny', countryIds: ['FRA', 'DEU', 'VAT'] };
    expect(() => createPlaceGame(tiny, europe, 1)).toThrow(/tiny/);
  });
});

describe('docs/geo/place-countries.md', () => {
  it('documents every exclusion and every country with omitted geometry', () => {
    for (const id of Object.keys(PLACE_EXCLUSIONS)) expect(placeDoc).toContain(id);
    const k = europe.projection.kmPerUnit;
    for (const c of europe.countries) {
      if (pieceOf(c, PLACE_RULES.piecePolicy, k).omittedPolygons.length > 0) {
        expect(placeDoc, c.id).toContain(c.id);
      }
    }
  });
});

const REFERENCE_GAME: readonly string[] = [
  'MNE',
  'POL',
  'SWE',
  'GRC',
  'LVA',
  'HRV',
  'BLR',
  'MDA',
  'AND',
  'IRL',
];
