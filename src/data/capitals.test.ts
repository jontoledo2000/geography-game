import { describe, expect, it } from 'vitest';
import capitalsFile from './capitals.json';
import { GAME_SETS } from './gameSets.ts';
import namesEn from './names.en.json';
import namesEs from './names.es.json';

interface Capital {
  readonly es: string;
  readonly en: string;
  readonly wikidata: string;
  readonly note?: { readonly es: string; readonly en: string };
  readonly decoy?: { readonly es: string; readonly en: string; readonly wikidata: string };
}
const capitals = capitalsFile.capitals as Readonly<Record<string, Capital>>;
const gameSetIds = [...new Set(GAME_SETS.flatMap((s) => s.countryIds))].sort();

describe('generated capitals', () => {
  it('covers exactly the countries of the game sets', () => {
    expect(Object.keys(capitals).sort()).toEqual(gameSetIds);
    expect(gameSetIds).toHaveLength(51);
  });

  it('records the pinned source', () => {
    expect(capitalsFile.source.sha256).toBe(
      '9b8e3de09048ef00dfc70357dbb9fa324493f214b5e0ae4daf1aa79a8d10116b',
    );
    expect(capitalsFile.source.version).toBe('v5.1.2');
  });

  it('applies the documented corrections and special cases', () => {
    expect(capitals.KAZ).toMatchObject({ es: 'Astaná', en: 'Astana', wikidata: 'Q1520' });
    expect(capitals.XKX).toMatchObject({ es: 'Pristina', en: 'Pristina' });
    expect(capitals.NLD).toMatchObject({ es: 'Ámsterdam', en: 'Amsterdam' });
    expect(capitals.NLD!.note!.es).toMatch(/La Haya/);
    expect(capitals.NLD!.note!.en).toMatch(/The Hague/);
    expect(capitals.CHE).toMatchObject({ es: 'Berna', en: 'Bern' });
    expect(capitals.ESP).toMatchObject({ es: 'Madrid', en: 'Madrid' });
    expect(capitals.UKR).toMatchObject({ es: 'Kiev', en: 'Kyiv' });
    expect(capitals.GEO).toMatchObject({ es: 'Tiflis', en: 'Tbilisi' });
    expect(capitals.AND!.es).toBe('Andorra la Vieja');
  });

  it('has notes exactly where capitality needs a clarification, in both languages', () => {
    const withNotes = Object.entries(capitals)
      .filter(([, c]) => c.note)
      .map(([id]) => id)
      .sort();
    expect(withNotes).toEqual(['CHE', 'LUX', 'MCO', 'NLD', 'SMR', 'VAT']);
    for (const id of withNotes) {
      expect(capitals[id]!.note!.es.trim(), id).not.toBe('');
      expect(capitals[id]!.note!.en.trim(), id).not.toBe('');
    }
  });

  it('has non-empty, unique names per language', () => {
    for (const locale of ['es', 'en'] as const) {
      const names = Object.values(capitals).map((c) => c[locale]);
      for (const n of names) expect(n.trim()).not.toBe('');
      expect(new Set(names).size, locale).toBe(names.length);
    }
  });

  it('picks the most populous non-capital city (≥ 50 000) as decoy', () => {
    const decoy = (id: string) => capitals[id]!.decoy?.es;
    expect(decoy('TUR')).toBe('Estambul');
    expect(decoy('CHE')).toBe('Zúrich');
    expect(decoy('DEU')).toBe('Hamburgo');
    expect(decoy('ITA')).toBe('Milán');
    expect(decoy('ESP')).toBe('Barcelona');
    expect(decoy('POL')).toBe('Łódź');
    expect(decoy('RUS')).toBe('San Petersburgo');
    expect(decoy('MDA')).toBe('Bălți');
    expect(decoy('KAZ')).toBe('Almaty');
    expect(capitals.KAZ!.decoy!.en).toBe('Almaty');
    expect(decoy('BIH')).toBe('Banja Luka');
    for (const id of ['AND', 'VAT', 'MLT', 'MNE', 'SMR', 'LIE', 'LUX', 'MCO', 'ISL']) {
      expect(capitals[id]!.decoy, id).toBeUndefined();
    }
  });

  it('never uses a capital or a country name as decoy (The Hague included)', () => {
    const capitalNames = new Set(Object.values(capitals).flatMap((c) => [c.es, c.en]));
    const countryNames = new Set([
      ...Object.values(namesEs.names),
      ...Object.values(namesEn.names),
    ]);
    for (const [id, c] of Object.entries(capitals)) {
      if (!c.decoy) continue;
      for (const name of [c.decoy.es, c.decoy.en]) {
        expect(capitalNames.has(name), `${id} ${name}`).toBe(false);
        expect(countryNames.has(name), `${id} ${name}`).toBe(false);
      }
    }
    expect(capitals.NLD!.decoy?.en).not.toBe('The Hague');
  });
});
