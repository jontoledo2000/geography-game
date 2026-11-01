import { describe, expect, it } from 'vitest';
import { GAME_SETS } from '../data/gameSets.ts';
import { countryName, gameSetName, getMessages } from './i18n.ts';

describe('i18n', () => {
  it('gives country names by id', () => {
    expect(countryName('es', 'NLD')).toBe('Países Bajos');
    expect(countryName('en', 'NLD')).toBe('Netherlands');
    expect(() => countryName('es', 'ZZZ')).toThrow();
  });

  it('names every GameSet in every locale', () => {
    for (const set of GAME_SETS) {
      expect(gameSetName('es', set.id)).not.toBe('');
      expect(gameSetName('en', set.id)).not.toBe('');
    }
    expect(gameSetName('es', 'europe-extended')).toBe('Europa');
    expect(() => gameSetName('es', 'nope')).toThrow();
  });

  it('has the same message sections in every locale', () => {
    const es = getMessages('es');
    const en = getMessages('en');
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const key of Object.keys(es) as (keyof typeof es)[]) {
      expect(Object.keys(en[key]).sort(), key).toEqual(Object.keys(es[key]).sort());
    }
    expect(en.locate.feedback.wrong('Austria', 2)).toBe('You tapped Austria. 2 attempts left.');
    expect(es.locate.feedback.wrong('Austria', 1)).toBe('Has tocado Austria. Queda 1 intento.');
    // No gender/number agreement with the country name.
    expect(es.locate.feedback.repeated('Islas Feroe')).toBe('Ya habías descartado Islas Feroe.');
    expect(es.locate.feedback.notInGame('Islas Åland')).toBe('Fuera de esta partida: Islas Åland.');
    expect(es.locate.feedback.revealed('Países Bajos')).toBe('La respuesta era Países Bajos.');
  });
});
