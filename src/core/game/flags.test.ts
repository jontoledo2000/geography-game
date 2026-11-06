import { describe, expect, it } from 'vitest';
import { flagsData } from '../../data/choiceData.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended, GAME_SETS } from '../../data/gameSets.ts';
import { parseSeed } from '../seed.ts';
import type { ChoiceQuestion } from './choice.ts';
import {
  createFlagsGame,
  createFlagsGameFor,
  FLAGS_RULES,
  flagKinds,
  flagsEligible,
} from './flags.ts';
import { nearestIds } from './nearest.ts';

const DIRECTIONS = ['mix', 'to-country', 'from-country'] as const;

describe('FLAGS_RULES', () => {
  it('holds the approved rules', () => {
    expect(FLAGS_RULES).toEqual({
      version: 1,
      questionsPerGame: 10,
      optionsPerQuestion: 4,
      maxAttempts: 2,
      pointsByAttempt: [100, 40],
      autoAdvanceMs: 1200,
    });
  });

  it('maps directions to question kinds', () => {
    expect(flagKinds('to-country')).toEqual(['flag-to-country']);
    expect(flagKinds('from-country')).toEqual(['country-to-flag']);
    expect(flagKinds('mix')).toEqual(['flag-to-country', 'country-to-flag']);
  });
});

describe('nearestIds', () => {
  it('returns the closest countries of the pool by label point', () => {
    const pool = GAME_SETS[1]!.countryIds;
    const near = nearestIds('HUN', pool, europe, 8);
    expect(near).toHaveLength(8);
    for (const id of ['SVK', 'AUT', 'ROU', 'SRB', 'HRV']) expect(near).toContain(id);
    expect(near).not.toContain('PRT');
    expect(near).not.toContain('HUN');
  });
});

describe('Flags games on real data', () => {
  it('every game-set country is eligible', () => {
    expect(GAME_SETS.map((s) => flagsEligible(s, europe, flagsData).length)).toEqual([44, 46, 51]);
  });

  const all: ChoiceQuestion[] = [];
  for (const set of GAME_SETS) {
    for (const direction of DIRECTIONS) {
      for (let seed = 1; seed <= 20; seed++) {
        all.push(...createFlagsGame(set, europe, flagsData, seed, direction).questions);
      }
    }
  }

  it('never builds an invalid question (one answer, 4 distinct options, no identical flags)', () => {
    for (const q of all) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options.filter((o) => o === q.correctId)).toHaveLength(1);
      const hashes = q.options.map((o) => flagsData.flagHash(o));
      expect(new Set(hashes).size).toBe(4);
      const names = q.options.map((o) => flagsData.names(o)[0]);
      expect(new Set(names).size).toBe(4);
    }
  });

  it('options are always countries with a flag (no capitals, no cities)', () => {
    for (const q of all) for (const o of q.options) expect(flagsData.names(o).length).toBe(2);
  });

  it('often includes a similar flag as a distractor', () => {
    const nordic = all.filter((q) => q.countryId === 'NOR');
    expect(
      nordic.some((q) => q.options.some((o) => ['DNK', 'ISL', 'SWE', 'FIN'].includes(o))),
    ).toBe(true);
  });

  it('a reference seed keeps producing the same game (bump version if this changes)', () => {
    const game = createFlagsGame(europeExtended, europe, flagsData, parseSeed('1x9k2q')!, 'mix');
    expect(game.questions.map((q) => [q.countryId, q.kind, ...q.options].join(' '))).toEqual(
      FLAGS_REFERENCE,
    );
  });
});

const FLAGS_REFERENCE: readonly string[] = [
  'MKD country-to-flag MNE SRB DNK MKD',
  'POL country-to-flag SVK POL ESP UKR',
  'SWE flag-to-country SWE LTU RUS DNK',
  'VAT flag-to-country MNE SMR MCO VAT',
  'LVA flag-to-country LVA EST NLD NOR',
  'GRC country-to-flag GBR ALB XKX GRC',
  'MNE country-to-flag GRC MNE MDA MKD',
  'MDA flag-to-country NOR ROU MDA POL',
  'AND country-to-flag AND MDA ITA LIE',
  'IRL country-to-flag GBR LUX IRL ROU',
];

describe('createFlagsGameFor', () => {
  it('asks exactly the given countries in order, distractors from the whole set', () => {
    const asked = ['LUX', 'ESP', 'MLT'];
    const game = createFlagsGameFor(asked, europeExtended, europe, flagsData, 7, 'mix');
    expect(game.questions.map((q) => q.countryId)).toEqual(asked);
    expect(game.session.questions).toEqual(asked);
    const pool = new Set(flagsEligible(europeExtended, europe, flagsData));
    for (const q of game.questions) for (const o of q.options) expect(pool.has(o)).toBe(true);
    expect(createFlagsGameFor(asked, europeExtended, europe, flagsData, 7, 'mix')).toEqual(game);
  });
});
