import { describe, expect, it } from 'vitest';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { GAME_SETS } from '../../data/gameSets.ts';
import { capitalNote, capitalPromptLabel, flagRatio, flagSrc, optionLabel } from './display.ts';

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
