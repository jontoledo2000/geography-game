import { describe, expect, it } from 'vitest';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { europe } from '../../data/europe.ts';
import { GAME_SETS } from '../../data/gameSets.ts';
import { fnv1a32 } from '../learning/merge.ts';
import { createCapitalsGame } from './capitals.ts';
import type { Direction } from './choice.ts';
import { createFlagsGame } from './flags.ts';
import { createLocateGame } from './locate.ts';
import { createPlaceGame } from './place.ts';

/**
 * Shared links replay games by seed: every existing seed must keep producing exactly the same game
 * (S6 A14). Fingerprints of seeds 1–30 for every set (and direction), recorded before S6 changed
 * choice.ts. If one changes on purpose, bump the mode's rules version.
 */
const SEEDS = Array.from({ length: 30 }, (_, n) => n + 1);
const DIRECTIONS: readonly Direction[] = ['mix', 'to-country', 'from-country'];
const fingerprint = (games: unknown[]) => fnv1a32(JSON.stringify(games)).toString(16);

function all(
  make: (setIndex: number, seed: number, direction: Direction) => unknown,
  directions = DIRECTIONS,
) {
  return fingerprint(
    GAME_SETS.flatMap((_, s) => directions.flatMap((d) => SEEDS.map((seed) => make(s, seed, d)))),
  );
}

describe('seed regression', () => {
  it('Locate', () => {
    expect(all((s, seed) => createLocateGame(GAME_SETS[s]!, europe, seed).questions, ['mix'])).toBe(
      '8167f48f',
    );
  });
  it('Place', () => {
    expect(all((s, seed) => createPlaceGame(GAME_SETS[s]!, europe, seed).questions, ['mix'])).toBe(
      '1413ca6c',
    );
  });
  it('Flags', () => {
    expect(
      all((s, seed, d) => createFlagsGame(GAME_SETS[s]!, europe, flagsData, seed, d).questions),
    ).toBe('a27b0165');
  });
  it('Capitals', () => {
    expect(
      all(
        (s, seed, d) => createCapitalsGame(GAME_SETS[s]!, europe, capitalsData, seed, d).questions,
      ),
    ).toBe('dba04801');
  });
});
