import { describe, expect, it } from 'vitest';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended } from '../../data/gameSets.ts';
import { modeOfSkill, SKILLS, skillOfMode, skillPool } from './skills.ts';

const data = { flags: flagsData, capitals: capitalsData };

describe('skillPool', () => {
  it.each([
    ['location', 46],
    ['shape', 42],
    ['flag', 46],
    ['capital', 46],
  ] as const)('europe-extended %s pool has %i items', (skill, n) => {
    expect(skillPool(skill, europeExtended, europe, data)).toHaveLength(n);
  });

  it('shape pool excludes RUS, VAT, MCO and SMR', () => {
    const pool = skillPool('shape', europeExtended, europe, data);
    for (const id of ['RUS', 'VAT', 'MCO', 'SMR']) expect(pool).not.toContain(id);
    expect(skillPool('location', europeExtended, europe, data)).toContain('RUS');
  });
});

describe('modes and skills', () => {
  it('maps modes and skills both ways', () => {
    expect(SKILLS.map(modeOfSkill)).toEqual(['locate', 'place', 'flags', 'capitals']);
    for (const skill of SKILLS) expect(skillOfMode(modeOfSkill(skill))).toBe(skill);
  });
});
