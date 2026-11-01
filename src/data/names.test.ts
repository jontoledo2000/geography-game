import { describe, expect, it } from 'vitest';
import { europe } from './europe.ts';
import namesEn from './names.en.json';
import namesEs from './names.es.json';

const ids = europe.countries.map((c) => c.id).sort();

describe('generated country names', () => {
  it('names every dataset id in both locales, with no empty names', () => {
    for (const file of [namesEs, namesEn]) {
      expect(Object.keys(file.names).sort(), file.locale).toEqual(ids);
      for (const [id, name] of Object.entries(file.names)) expect(name.trim(), id).not.toBe('');
    }
  });

  it('records its source and applies the documented corrections', () => {
    expect(namesEs.source).toMatch(/^CLDR \d+/);
    expect(namesEs.names.DEU).toBe('Alemania');
    expect(namesEn.names.DEU).toBe('Germany');
    expect(namesEs.names.PSE).toBe('Palestina');
    expect(namesEs.names.ALA).toBe('Islas Åland');
    expect(namesEs.names.XKX).toBe('Kosovo');
    expect(namesEn.names.BIH).toBe('Bosnia and Herzegovina');
    expect(namesEs.overrides).toEqual(['ALA', 'PSE']);
    expect(namesEn.overrides).toEqual(['BIH', 'PSE']);
  });
});
