import { describe, expect, it } from 'vitest';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended } from '../../data/gameSets.ts';
import { capitalOption } from '../game/capitals.ts';
import type { ChoiceFormat } from './exercise.ts';
import { choiceExercise, type OptionData } from './options.ts';

const data: OptionData = { dataset: europe, flags: flagsData, capitals: capitalsData };
const ANCHORS = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'];
const make = (entity: string, format: ChoiceFormat, seen: readonly string[], seed = 7) =>
  choiceExercise(entity, format, seen, europeExtended, data, seed);

describe('choiceExercise', () => {
  it('fc with 5 seen countries: 4 distinct country options, one of them the country', () => {
    const e = make('ITA', 'fc', ANCHORS)!;
    expect(e).toMatchObject({ kind: 'choice', entity: 'ITA', format: 'fc', correctId: 'ITA' });
    expect(e.options).toHaveLength(4);
    expect(new Set(e.options).size).toBe(4);
    expect(e.options).toContain('ITA');
    expect(e.options.every((o) => ANCHORS.includes(o))).toBe(true);
  });

  it('cf: options are countries too (shown as flags)', () => {
    const e = make('DEU', 'cf', ANCHORS)!;
    expect(e.correctId).toBe('DEU');
    expect(e.options.every((o) => ANCHORS.includes(o))).toBe(true);
  });

  it.each(['fc2', 'cf2', 'kc2', 'ck2', 'mn2'] as const)('%s offers exactly 2 options', (format) => {
    const e = make('ESP', format, ANCHORS)!;
    expect(e.options).toHaveLength(2);
    expect(e.options).toContain(e.correctId);
  });

  it('kc: options are countries; ck: options are capitals and the right one is its capital', () => {
    const kc = make('FRA', 'kc', ANCHORS)!;
    expect(kc.correctId).toBe('FRA');
    expect(kc.options.every((o) => ANCHORS.includes(o))).toBe(true);
    const ck = make('FRA', 'ck', ANCHORS)!;
    expect(ck.correctId).toBe(capitalOption('FRA'));
    expect(ck.options).toHaveLength(4);
    expect(ck.options).toContain(capitalOption('FRA'));
  });

  it('mn: options are countries taken only from the seen ones', () => {
    const e = make('GBR', 'mn', ANCHORS)!;
    expect(e.correctId).toBe('GBR');
    expect(e.options).toHaveLength(4);
    expect(e.options.every((o) => ANCHORS.includes(o))).toBe(true);
  });

  it('with 3 seen countries a 4-option format gives 3 options', () => {
    for (const format of ['fc', 'cf', 'kc', 'mn'] as const) {
      const e = make('ESP', format, ['ESP', 'FRA', 'ITA'])!;
      expect(e.options).toHaveLength(3);
      expect(new Set(e.options).size).toBe(3);
    }
  });

  it('with a single seen country there is nothing to choose from: null', () => {
    for (const format of ['fc', 'cf', 'kc', 'mn', 'fc2', 'mn2'] as const) {
      expect(make('ESP', format, ['ESP'])).toBeNull();
    }
  });

  it('a country that is not among the seen ones, or unknown, gives null and never throws', () => {
    expect(make('PRT', 'fc', ANCHORS)).toBeNull();
    expect(make('ZZZ', 'kc', [...ANCHORS, 'ZZZ'])).toBeNull();
  });

  it('never offers two options that would look the same', () => {
    const all = europeExtended.countryIds;
    for (const entity of all) {
      for (const format of ['fc', 'cf', 'kc', 'ck', 'mn'] as const) {
        const e = make(entity, format, all, 11);
        if (!e) continue;
        expect(new Set(e.options).size).toBe(e.options.length);
        expect(e.options).toContain(e.correctId);
      }
    }
  });

  it('same arguments and seed → same exercise; the seed changes it', () => {
    expect(make('ITA', 'fc', ANCHORS, 3)).toEqual(make('ITA', 'fc', ANCHORS, 3));
    const variants = new Set(
      [1, 2, 3, 4, 5, 6].map((s) => make('ITA', 'fc', ANCHORS, s)!.options.join()),
    );
    expect(variants.size).toBeGreaterThan(1);
  });
});
