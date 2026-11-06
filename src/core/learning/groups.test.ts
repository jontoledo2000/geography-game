import { describe, expect, it } from 'vitest';
import type { GameSet } from '../game/gameSet.ts';
import { checkPartition, groupGameSet, type GroupList } from './groups.ts';

const set: GameSet = {
  id: 'test-set',
  name: 'Test',
  region: 'europe',
  criteria: 'test',
  countryIds: ['AAA', 'BBB', 'CCC', 'DDD'],
};

describe('checkPartition', () => {
  it('accepts an exact partition', () => {
    const list: GroupList = {
      setId: 'test-set',
      groups: [
        { id: 'one', countryIds: ['AAA', 'BBB'] },
        { id: 'two', countryIds: ['CCC', 'DDD'] },
      ],
    };
    expect(checkPartition(list, set)).toEqual({ duplicates: [], missing: [], extra: [] });
  });

  it('detects duplicates, missing and extra ids', () => {
    const list: GroupList = {
      setId: 'test-set',
      groups: [
        { id: 'one', countryIds: ['AAA', 'BBB'] },
        { id: 'two', countryIds: ['BBB', 'ZZZ'] },
      ],
    };
    expect(checkPartition(list, set)).toEqual({
      duplicates: ['BBB'],
      missing: ['CCC', 'DDD'],
      extra: ['ZZZ'],
    });
  });
});

describe('groupGameSet', () => {
  it('restricts a GameSet to the group', () => {
    const g = groupGameSet({ id: 'one', countryIds: ['AAA', 'BBB'] }, set);
    expect(g.id).toBe('group:one');
    expect(g.countryIds).toEqual(['AAA', 'BBB']);
    expect(g.region).toBe('europe');
  });
});
