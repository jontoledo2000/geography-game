import { describe, expect, it } from 'vitest';
import { capitalsData } from '../../data/choiceData.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended, europeWithTranscontinental, GAME_SETS } from '../../data/gameSets.ts';
import { parseSeed } from '../seed.ts';
import {
  CAPITALS_RULES,
  capitalKinds,
  capitalsEligible,
  createCapitalsGame,
  createCapitalsGameFor,
} from './capitals.ts';
import type { ChoiceQuestion } from './choice.ts';

const DIRECTIONS = ['mix', 'to-country', 'from-country'] as const;

/** Every text an option can show, in both languages. */
const labels = (optionId: string) => capitalsData.optionLabels(optionId);

describe('CAPITALS_RULES', () => {
  it('holds the approved rules, as an object of its own', () => {
    expect(CAPITALS_RULES).toEqual({
      version: 1,
      questionsPerGame: 10,
      optionsPerQuestion: 4,
      maxAttempts: 2,
      pointsByAttempt: [100, 40],
      autoAdvanceMs: 1200,
    });
  });

  it('maps directions to question kinds', () => {
    expect(capitalKinds('to-country')).toEqual(['capital-to-country']);
    expect(capitalKinds('from-country')).toEqual(['country-to-capital']);
    expect(capitalKinds('mix')).toEqual(['capital-to-country', 'country-to-capital']);
  });
});

describe('Capitals games on real data', () => {
  it('every game-set country is eligible (none excluded for being easy)', () => {
    expect(GAME_SETS.map((s) => capitalsEligible(s, europe, capitalsData).length)).toEqual([
      44, 46, 51,
    ]);
  });

  const all: ChoiceQuestion[] = [];
  for (const set of GAME_SETS) {
    for (const direction of DIRECTIONS) {
      for (let seed = 1; seed <= 20; seed++) {
        all.push(...createCapitalsGame(set, europe, capitalsData, seed, direction).questions);
      }
    }
  }

  it('never builds an invalid question (one answer, 4 options that look different)', () => {
    for (const q of all) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options.filter((o) => o === q.correctId)).toHaveLength(1);
      for (const locale of [0, 1]) {
        const shown = q.options.map((o) => labels(o)[locale]);
        expect(new Set(shown).size, shown.join(', ')).toBe(4);
      }
    }
  });

  it('options match the kind: countries, or capitals and decoy cities', () => {
    for (const q of all) {
      for (const o of q.options) {
        if (q.kind === 'capital-to-country') expect(o).toMatch(/^[A-Z]{3}$/);
        else expect(o).toMatch(/^(cap:[A-Z]{3}|city:Q\d+)$/);
        expect(labels(o)).toHaveLength(2);
      }
      if (q.kind === 'country-to-capital') expect(q.correctId).toBe(`cap:${q.countryId}`);
    }
  });

  it('never offers The Hague, and a question about the Netherlands answers Amsterdam', () => {
    for (const q of all) {
      for (const o of q.options) expect(labels(o)).not.toContain('La Haya');
      for (const o of q.options) expect(labels(o)).not.toContain('The Hague');
    }
    const nld = all.filter((q) => q.countryId === 'NLD' && q.kind === 'country-to-capital');
    expect(nld.length).toBeGreaterThan(0);
    for (const q of nld) expect(labels(q.correctId)).toEqual(['Ámsterdam', 'Amsterdam']);
  });

  it('uses the decoy city for "capital of X?" questions', () => {
    const tur = all.filter((q) => q.countryId === 'TUR' && q.kind === 'country-to-capital');
    expect(tur.length).toBeGreaterThan(0);
    for (const q of tur) expect(q.options.map((o) => labels(o)[0])).toContain('Estambul');
  });

  it('a decoy city never appears outside "capital of X?" questions', () => {
    for (const q of all) {
      if (q.kind !== 'country-to-capital') {
        expect(q.options.some((o) => o.startsWith('city:'))).toBe(false);
      }
    }
  });

  it('a reference seed keeps producing the same game (bump version if this changes)', () => {
    const game = createCapitalsGame(
      europeExtended,
      europe,
      capitalsData,
      parseSeed('1x9k2q')!,
      'mix',
    );
    expect(game.questions.map((q) => [q.countryId, q.kind, ...q.options].join(' '))).toEqual(
      CAPITALS_REFERENCE,
    );
  });
});

const CAPITALS_REFERENCE: readonly string[] = [
  'MKD country-to-capital cap:BGR cap:MNE cap:EST cap:MKD',
  'POL country-to-capital cap:SVK cap:POL cap:ESP city:Q580',
  'SWE capital-to-country SWE LTU RUS NOR',
  'VAT capital-to-country MNE SMR MCO VAT',
  'LVA capital-to-country LVA BLR EST SWE',
  'GRC country-to-capital cap:GBR city:Q17151 cap:MKD cap:GRC',
  'MNE country-to-capital cap:GRC cap:MNE cap:MDA cap:SRB',
  'MDA capital-to-country NOR ROU MDA POL',
  'AND country-to-capital cap:AND cap:LUX cap:CHE cap:FRA',
  'IRL country-to-capital cap:GBR cap:LUX cap:IRL city:Q36647',
];

describe('createCapitalsGameFor', () => {
  it('asks exactly the given countries in order', () => {
    const asked = ['NLD', 'CHE', 'KAZ'];
    const game = createCapitalsGameFor(
      asked,
      europeWithTranscontinental,
      europe,
      capitalsData,
      3,
      'from-country',
    );
    expect(game.questions.map((q) => q.countryId)).toEqual(asked);
    expect(game.questions.every((q) => q.kind === 'country-to-capital')).toBe(true);
  });
});
