import { describe, expect, it } from 'vitest';
import type { ChoiceQuestion } from '../../core/game/choice.ts';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { GAME_SETS } from '../../data/gameSets.ts';
import {
  capitalNote,
  capitalPromptLabel,
  feedbackText,
  flagRatio,
  flagSrc,
  optionLabel,
} from './display.ts';

const ids = [...new Set(GAME_SETS.flatMap((s) => s.countryIds))];

describe('option labels', () => {
  it('shows countries, capitals and decoy cities in the chosen language', () => {
    expect(optionLabel('cap:KAZ', 'es')).toBe('Astaná');
    expect(optionLabel('cap:KAZ', 'en')).toBe('Astana');
    expect(optionLabel(`city:${capitalsData.decoyOf('TUR')!.slice(5)}`, 'es')).toBe('Estambul');
    expect(optionLabel('LUX', 'en')).toBe('Luxembourg');
    expect(optionLabel('LUX', 'es')).toBe('Luxemburgo');
  });

  it('labels every eligible country and capital in both languages', () => {
    for (const id of ids) {
      for (const locale of ['es', 'en'] as const) {
        expect(optionLabel(id, locale).trim(), id).not.toBe('');
        expect(optionLabel(`cap:${id}`, locale).trim(), id).not.toBe('');
      }
    }
  });

  it('fails loudly for an unknown option', () => {
    expect(() => optionLabel('cap:ZZZ', 'es')).toThrow();
  });
});

describe('flags', () => {
  it('points to the shipped file and keeps its proportion', () => {
    expect(flagSrc('CHE')).toMatch(/flags\/[0-9a-f]{16}\.svg$/);
    expect(flagRatio('CHE')).toBeCloseTo(1, 2);
    expect(flagRatio('GBR')).toBeCloseTo(2, 2);
    for (const id of ids) expect(flagsData.flagHash(id), id).toBeDefined();
  });

  it('file names never contain a country name (only our ids)', () => {
    for (const id of ids) {
      const file = flagSrc(id).split('/').pop()!;
      expect(file).toMatch(/^[0-9a-f]{16}\.svg$/);
      expect(file).not.toContain(id);
    }
  });
});

describe('capital notes', () => {
  it('exist in both languages where needed, and only there', () => {
    expect(capitalNote('NLD', 'es')).toMatch(/La Haya/);
    expect(capitalNote('MCO', 'en')).toMatch(/city-state/);
    expect(capitalNote('ESP', 'es')).toBeUndefined();
  });
});

describe('capital in a "which country?" prompt', () => {
  it('says "the city of" when capital and country share their name', () => {
    expect(capitalPromptLabel('LUX', 'es')).toBe('la ciudad de Luxemburgo');
    expect(capitalPromptLabel('SMR', 'en')).toBe('the city of San Marino');
    expect(capitalPromptLabel('MCO', 'es')).toBe('la ciudad de Mónaco');
  });

  it('keeps names that already say it, and every other capital as is', () => {
    expect(capitalPromptLabel('VAT', 'es')).toBe('Ciudad del Vaticano');
    expect(capitalPromptLabel('VAT', 'en')).toBe('Vatican City');
    expect(capitalPromptLabel('ESP', 'es')).toBe('Madrid');
    expect(capitalPromptLabel('AND', 'es')).toBe('Andorra la Vieja');
  });
});

describe('feedback text', () => {
  const flagQuestion = {
    countryId: 'LUX',
    kind: 'country-to-flag' as const,
    correctId: 'LUX',
    options: ['NLD', 'DEU', 'LUX', 'BEL'],
  };

  it('a revealed flag answer names its option number, not a colour', () => {
    const text = feedbackText({ kind: 'revealed', correctId: 'LUX' }, flagQuestion, 'es');
    expect(text).toBe('Era la opción 3.');
    expect(feedbackText({ kind: 'revealed', correctId: 'LUX' }, flagQuestion, 'en')).toBe(
      'It was option 3.',
    );
    expect(text).not.toMatch(/verde|green/i);
  });

  it('a revealed text answer names it', () => {
    const q = {
      countryId: 'TUR',
      kind: 'country-to-capital' as const,
      correctId: 'cap:TUR',
      options: ['cap:TUR'],
    };
    expect(feedbackText({ kind: 'revealed', correctId: 'cap:TUR' }, q, 'es')).toBe('Era Ankara.');
  });

  it('correct and wrong feedback', () => {
    expect(feedbackText({ kind: 'correct', points: 40 }, flagQuestion, 'es')).toBe(
      '¡Correcto! +40',
    );
    expect(feedbackText({ kind: 'wrong', attemptsLeft: 1 }, flagQuestion, 'es')).toBe(
      'No. Te queda 1 intento.',
    );
  });
});

describe('feedbackText in guided and review sessions', () => {
  it('a correct answer says so without points when the session is not scored', () => {
    const q: ChoiceQuestion = {
      countryId: 'ESP',
      kind: 'flag-to-country',
      options: ['ESP', 'FRA', 'ITA', 'PRT'],
      correctId: 'ESP',
    };
    expect(feedbackText({ kind: 'correct', points: 100 }, q, 'es', false)).toBe('¡Correcto!');
    expect(feedbackText({ kind: 'correct', points: 100 }, q, 'es')).toBe('¡Correcto! +100');
  });
});
