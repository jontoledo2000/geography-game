import { describe, expect, it } from 'vitest';
import { checkPartition } from '../core/learning/groups.ts';
import { getMessages } from '../i18n/i18n.ts';
import { EUROPE_GROUPS } from './didacticGroups.ts';
import { GAME_SETS } from './gameSets.ts';

describe('EUROPE_GROUPS', () => {
  const set = GAME_SETS.find((s) => s.id === EUROPE_GROUPS.setId)!;

  it('targets europe-extended', () => {
    expect(EUROPE_GROUPS.setId).toBe('europe-extended');
    expect(set).toBeDefined();
  });

  it('is an exact partition of its GameSet', () => {
    expect(checkPartition(EUROPE_GROUPS, set)).toEqual({ duplicates: [], missing: [], extra: [] });
  });

  it('keeps the approved order and every group has 3 to 6 countries', () => {
    expect(EUROPE_GROUPS.groups.map((g) => g.id)).toEqual([
      'anchors',
      'atlantic',
      'central',
      'nordic',
      'east',
      'baltic',
      'west-balkans',
      'south-balkans',
      'microstates',
    ]);
    expect(EUROPE_GROUPS.groups[0]!.countryIds).toEqual(['ESP', 'FRA', 'ITA', 'DEU', 'GBR']);
    for (const g of EUROPE_GROUPS.groups) {
      expect(g.countryIds.length).toBeGreaterThanOrEqual(3);
      expect(g.countryIds.length).toBeLessThanOrEqual(6);
    }
  });

  it('every group has a name in every locale', () => {
    for (const locale of ['es', 'en'] as const) {
      const names = getMessages(locale).learning.groups;
      for (const g of EUROPE_GROUPS.groups) expect(names[g.id], `${locale} ${g.id}`).toBeTruthy();
    }
    expect(getMessages('es').learning.groups.anchors).toBe('Anclas');
  });
});
