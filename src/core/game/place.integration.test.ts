import { describe, expect, it } from 'vitest';
import { europe } from '../../data/europe.ts';
import { GAME_SETS } from '../../data/gameSets.ts';
import { pieceOf } from '../geo/piece.ts';
import type { Point } from '../geo/types.ts';
import { createRng } from '../random.ts';
import { createPlaceGame, PLACE_RULES, placeAnswerId, placeableIds } from './place.ts';
import { evaluatePlacement, toleranceKm } from './placement.ts';
import { nextQuestion, submitAnswer, summarize } from './session.ts';

const K = europe.projection.kmPerUnit;
const tolOf = (id: string) =>
  toleranceKm(
    pieceOf(
      europe.countries.find((c) => c.id === id)!,
      PLACE_RULES.piecePolicy,
      K,
    ).areaKm2,
    PLACE_RULES.tolerance,
  );

/** Plays a game dropping every piece at `factor` × its tolerance, in a seeded random direction. */
function play(setIndex: number, seed: number, factor: number) {
  const set = GAME_SETS[setIndex]!;
  let s = createPlaceGame(set, europe, seed);
  const rng = createRng(seed ^ 0x5eed);
  for (let q = 0; q < 10; q++) {
    const id = s.questions[q]!;
    for (let attempt = 1; s.phase.kind === 'asking'; attempt++) {
      const angle = rng.next() * 2 * Math.PI;
      const km = tolOf(id) * factor;
      const offset: Point = [(Math.cos(angle) * km) / K, (Math.sin(angle) * km) / K];
      const { correct } = evaluatePlacement(offset, K, tolOf(id));
      s = submitAnswer(s, placeAnswerId(attempt), correct, PLACE_RULES).state;
    }
    s = nextQuestion(s, q);
  }
  return summarize(s, PLACE_RULES);
}

describe('Place on the real map data', () => {
  const cases = GAME_SETS.flatMap((_, i) =>
    Array.from({ length: 20 }, (_, j) => [i, j + 1] as const),
  );

  it.each(cases)('set %i seed %i: drops at 0.9 × tolerance score 1000', (i, seed) => {
    const r = play(i, seed, 0.9);
    expect(r.score).toBe(1000);
    expect(r.firstTry).toBe(10);
  });

  it.each(cases)('set %i seed %i: drops at 1.1 × tolerance reveal all 10', (i, seed) => {
    const r = play(i, seed, 1.1);
    expect(r.score).toBe(0);
    expect(r.revealed).toBe(10);
  });

  it('tolerances match the documented table (±0.5 km)', () => {
    const table: Record<string, number> = {
      LIE: 25, AND: 25, MLT: 25, LUX: 25, CYP: 28.9, XKX: 31.3, MNE: 35.1, SVN: 42.7,
      MKD: 47.8, ALB: 50.5, BEL: 52.4, MDA: 54.6, NLD: 57.7, CHE: 61, DNK: 61.8, EST: 64,
      HRV: 70.3, PRT: 88.9, HUN: 91.5, ISL: 95.7, BGR: 100.7, GRC: 108.7,
      DEU: 120, FRA: 120, ESP: 120, ITA: 120, POL: 120, GBR: 120, NOR: 120, UKR: 120,
    }; // prettier-ignore
    for (const [id, km] of Object.entries(table)) {
      expect(Math.abs(tolOf(id) - km), id).toBeLessThanOrEqual(0.5);
    }
  });

  it('every placeable country has a tolerance within [25, 120] km', () => {
    for (const set of GAME_SETS) {
      for (const id of placeableIds(set, europe)) {
        expect(tolOf(id)).toBeGreaterThanOrEqual(25);
        expect(tolOf(id)).toBeLessThanOrEqual(120);
      }
    }
  });
});
