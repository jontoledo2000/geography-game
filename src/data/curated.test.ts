import capitalesDoc from '../../docs/geo/capitales.md?raw';
import banderasDoc from '../../docs/geo/banderas.md?raw';
import { describe, expect, it } from 'vitest';
import { CAPITAL_CONFUSION_GROUPS } from './capitalConfusions.ts';
import { groupmates } from './curated.ts';
import { europe } from './europe.ts';
import { FLAG_SIMILARITY_GROUPS } from './flagSimilarity.ts';
import { GAME_SETS } from './gameSets.ts';

const inGameSets = new Set(GAME_SETS.flatMap((s) => s.countryIds));
const inDataset = new Set(europe.countries.map((c) => c.id));

describe.each([
  ['flag similarity', FLAG_SIMILARITY_GROUPS, banderasDoc],
  ['capital confusion', CAPITAL_CONFUSION_GROUPS, capitalesDoc],
] as const)('%s groups', (_, groups, doc) => {
  it('use known game-set ids, at least two per group, without repeats', () => {
    for (const g of groups) {
      expect(g.ids.length, g.name).toBeGreaterThanOrEqual(2);
      expect(new Set(g.ids).size, g.name).toBe(g.ids.length);
      for (const id of g.ids) {
        expect(inDataset.has(id), `${g.name} ${id}`).toBe(true);
        expect(inGameSets.has(id), `${g.name} ${id}`).toBe(true);
      }
    }
  });

  it('are documented', () => {
    for (const g of groups) {
      expect(doc, g.name).toContain(g.name);
      for (const id of g.ids) expect(doc, `${g.name} ${id}`).toContain(id);
    }
  });
});

describe('groupmates', () => {
  it('lists the other members of every group of an id, without duplicates', () => {
    const flags = groupmates(FLAG_SIMILARITY_GROUPS, 'SVK');
    expect(flags).toContain('SVN');
    expect(flags).toContain('RUS');
    expect(flags).not.toContain('SVK');
    expect(new Set(flags).size).toBe(flags.length);
    const capitals = groupmates(CAPITAL_CONFUSION_GROUPS, 'SVK');
    expect(capitals).toContain('SVN');
    expect(capitals).toContain('CZE');
  });

  it('is empty for an id in no group', () => {
    expect(groupmates([{ name: 'x', ids: ['AAA', 'BBB'] }], 'CCC')).toEqual([]);
  });
});
