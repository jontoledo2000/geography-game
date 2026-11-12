import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../core/lesson/exercise.ts';
import type { Reply } from '../../core/lesson/lesson.ts';
import {
  feedbackOf,
  boundsOf,
  choiceOptionState,
  choiceQuestion,
  choiceReply,
  feedbackDelay,
  mapFrame,
  revealBounds,
  sheetInset,
  tapReply,
} from './lessonView.ts';
import { europe } from '../../data/europe.ts';

const ALL = ['ESP', 'FRA', 'ITA', 'DEU', 'GBR', 'PRT'];
const th = { kind: 'tap', entity: 'FRA', candidates: ['ESP', 'FRA'], format: 'th' } as const;
const tf = { kind: 'tap', entity: 'FRA', candidates: null, format: 'tf' } as const;
const fm = { kind: 'tap', entity: 'FRA', candidates: null, format: 'fm' } as const;
const choice = (format: 'fc' | 'cf' | 'kc' | 'ck' | 'mn' | 'mn2' | 'fc2') =>
  ({
    kind: 'choice',
    entity: 'ITA',
    format,
    options: format === 'ck' ? ['cap:ITA', 'cap:FRA'] : ['ITA', 'FRA', 'ESP', 'DEU'],
    correctId: format === 'ck' ? 'cap:ITA' : 'ITA',
  }) as const;
const right: Reply = { entity: 'FRA', outcome: 0, wrong: [] };
const wrong: Reply = { entity: 'FRA', outcome: 2, wrong: ['ESP'] };

describe('mapFrame', () => {
  it('th: only the candidates are active, all highlighted, framed together, with markers', () => {
    const f = mapFrame(th, null, 0, ALL)!;
    expect(f.activeIds).toEqual(['ESP', 'FRA']);
    expect([...f.highlights]).toEqual([
      ['ESP', 'selected'],
      ['FRA', 'selected'],
    ]);
    expect(f.focusIds).toEqual(['ESP', 'FRA']);
    expect([f.selectable, f.showLabel, f.markersAlways]).toEqual([true, false, true]);
  });

  it('tf and fm: every country is active, nothing highlighted, the whole set framed', () => {
    for (const e of [tf, fm]) {
      const f = mapFrame(e, null, 0, ALL)!;
      expect(f.activeIds).toEqual(ALL);
      expect(f.highlights.size).toBe(0);
      expect(f.focusIds).toEqual(ALL);
      expect([f.selectable, f.showLabel, f.markersAlways]).toEqual([true, false, false]);
    }
  });

  it('after a right tap the country is correct and the map no longer selects', () => {
    const f = mapFrame(tf, right, 0, ALL)!;
    expect([...f.highlights]).toEqual([['FRA', 'correct']]);
    expect(f.selectable).toBe(false);
  });

  it('after a wrong tap: the tapped country is wrong, the answer revealed and framed', () => {
    const f = mapFrame(tf, wrong, 0, ALL)!;
    expect([...f.highlights]).toEqual([
      ['ESP', 'wrong'],
      ['FRA', 'revealed'],
    ]);
    expect(f.focusIds).toEqual(['FRA']);
  });

  it('th: after a wrong tap only the answer is framed (the candidates may not fit above the sheet)', () => {
    expect(mapFrame(th, wrong, 0, ALL)!.focusIds).toEqual(['FRA']);
    expect(mapFrame(th, right, 0, ALL)!.focusIds).toEqual(['ESP', 'FRA']);
  });

  it('present: frames the entity at presentIndex; its name shows only when teaching location', () => {
    const present: Exercise = { kind: 'present', entities: ['ESP', 'FRA'], show: 'location' };
    const f = mapFrame(present, null, 1, ALL)!;
    expect([...f.highlights]).toEqual([['FRA', 'selected']]);
    expect(f.focusIds).toEqual(['FRA']);
    expect([f.showLabel, f.markersAlways]).toEqual([true, true]);
    expect(mapFrame({ ...present, show: 'flag' }, null, 0, ALL)!.showLabel).toBe(false);
    expect(mapFrame(present, null, 9, ALL)!.focusIds).toEqual(['FRA']);
  });

  it('mn: the country is highlighted without its name and the map does not select', () => {
    const f = mapFrame(choice('mn'), null, 0, ALL)!;
    expect([...f.highlights]).toEqual([['ITA', 'selected']]);
    expect([f.selectable, f.showLabel]).toEqual([false, false]);
    expect(f.focusIds).toEqual(['ITA', 'ITA', 'FRA', 'ESP', 'DEU']);
    const after = mapFrame(choice('mn2'), { entity: 'ITA', outcome: 2, wrong: ['FRA'] }, 0, ALL)!;
    expect([...after.highlights]).toEqual([['ITA', 'revealed']]);
  });

  it('flag, capital, match and place exercises have no map', () => {
    for (const format of ['fc', 'cf', 'kc', 'ck', 'fc2'] as const) {
      expect(mapFrame(choice(format), null, 0, ALL)).toBeNull();
    }
    expect(
      mapFrame({ kind: 'match', entities: ['ESP', 'FRA'], format: 'mf' }, null, 0, ALL),
    ).toBeNull();
    expect(mapFrame({ kind: 'place', entities: ['ESP'] }, null, 0, ALL)).toBeNull();
  });
});

describe('replies', () => {
  it('a tap on the answer is right; on another candidate, wrong with what was tapped', () => {
    expect(tapReply(th, 'FRA', ALL)).toEqual(right);
    expect(tapReply(th, 'ESP', ALL)).toEqual(wrong);
  });

  it('a tap outside the candidates, on the sea or on a context country is not an answer', () => {
    expect(tapReply(th, 'ITA', ALL)).toBeNull();
    expect(tapReply(tf, null, ALL)).toBeNull();
    expect(tapReply(tf, 'RUS', ALL)).toBeNull();
    expect(tapReply(tf, 'ITA', ALL)).toEqual({ entity: 'FRA', outcome: 2, wrong: ['ITA'] });
  });

  it('choosing an option: right, wrong with the option chosen, or nothing if it is not one', () => {
    expect(choiceReply(choice('fc'), 'ITA')).toEqual({ entity: 'ITA', outcome: 0, wrong: [] });
    expect(choiceReply(choice('fc'), 'FRA')).toEqual({ entity: 'ITA', outcome: 2, wrong: ['FRA'] });
    expect(choiceReply(choice('fc'), 'PRT')).toBeNull();
    expect(choiceReply(choice('ck'), 'cap:FRA')!.wrong).toEqual(['cap:FRA']);
  });
});

describe('choice drawing', () => {
  it('maps every format to the question kind the choice view draws', () => {
    expect(choiceQuestion(choice('fc')).kind).toBe('flag-to-country');
    expect(choiceQuestion(choice('fc2')).kind).toBe('flag-to-country');
    expect(choiceQuestion(choice('cf')).kind).toBe('country-to-flag');
    expect(choiceQuestion(choice('kc')).kind).toBe('capital-to-country');
    expect(choiceQuestion(choice('ck')).kind).toBe('country-to-capital');
    expect(choiceQuestion(choice('mn')).kind).toBe('capital-to-country');
    expect(choiceQuestion(choice('ck'))).toMatchObject({ countryId: 'ITA', correctId: 'cap:ITA' });
  });

  it('options are idle until answered; then the answer and the mistake are marked', () => {
    const e = choice('fc');
    expect(choiceOptionState(e, null, 'ITA')).toBe('idle');
    const ok: Reply = { entity: 'ITA', outcome: 0, wrong: [] };
    expect(choiceOptionState(e, ok, 'ITA')).toBe('correct');
    expect(choiceOptionState(e, ok, 'FRA')).toBe('idle');
    const bad: Reply = { entity: 'ITA', outcome: 2, wrong: ['FRA'] };
    expect(choiceOptionState(e, bad, 'ITA')).toBe('revealed');
    expect(choiceOptionState(e, bad, 'FRA')).toBe('wrong');
    expect(choiceOptionState(e, bad, 'ESP')).toBe('idle');
  });
});

describe('feedbackDelay and boundsOf', () => {
  it('a right answer moves on by itself; a wrong one waits; placing always moves on', () => {
    expect(feedbackDelay(tf, true)).toBe(900);
    expect(feedbackDelay(tf, false)).toBeNull();
    expect(feedbackDelay({ kind: 'place', entities: ['ESP'] }, false)).toBe(400);
  });

  it('boundsOf is the box around the countries it knows', () => {
    const dataset = {
      countries: [
        { id: 'A', bbox: [0, 0, 2, 2] },
        { id: 'B', bbox: [1, -1, 5, 1] },
        { id: 'C', bbox: [9, 9, 10, 10] },
      ],
    } as unknown as Parameters<typeof boundsOf>[1];
    expect(boundsOf(['A', 'B', 'Z'], dataset)).toEqual([0, -1, 5, 2]);
    expect(boundsOf(['Z'], dataset)).toBeNull();
  });
});

describe('feedbackOf (S7 feedback sheet)', () => {
  const labels = {
    country: (id: string) => ({ FRA: 'Francia', DEU: 'Alemania', ITA: 'Italia' })[id] ?? id,
    option: (id: string) => ({ 'cap:FRA': 'París', 'cap:ITA': 'Roma' })[id] ?? id,
  };
  const wrongAt = (entity: string, picked: string): Reply => ({
    entity,
    outcome: 2,
    wrong: [picked],
  });
  it('a right answer: short confirmation, nothing chosen, nothing comes back', () => {
    expect(feedbackOf(tf, { entity: 'FRA', outcome: 0, wrong: [] }, true, labels)).toEqual({
      kind: 'right',
      answer: 'Francia',
      chosen: null,
      comesBack: false,
    });
  });
  it('a wrong tap names the answer and the country tapped; in a lesson it comes back', () => {
    expect(feedbackOf(tf, wrongAt('FRA', 'DEU'), true, labels)).toEqual({
      kind: 'wrong',
      answer: 'Francia',
      chosen: { kind: 'country', name: 'Alemania' },
      comesBack: true,
    });
  });
  it('in a challenge (no requeue) nothing comes back', () => {
    expect(feedbackOf(tf, wrongAt('FRA', 'DEU'), false, labels)?.comesBack).toBe(false);
  });
  it('country → capital: the capitals; country → flag: the flag of the country chosen', () => {
    const ck = { ...choice('ck'), correctId: 'cap:FRA' } as Exercise;
    expect(feedbackOf(ck, wrongAt('FRA', 'cap:ITA'), true, labels)).toMatchObject({
      answer: 'París',
      chosen: { kind: 'capital', name: 'Roma' },
    });
    expect(feedbackOf(choice('cf'), wrongAt('FRA', 'ITA'), true, labels)?.chosen).toEqual({
      kind: 'flag',
      name: 'Italia',
    });
  });
  it('no sheet for presentations, matching and placing', () => {
    expect(
      feedbackOf({ kind: 'present', entities: ['FRA'], show: 'location' }, null, true, labels),
    ).toBeNull();
    expect(feedbackOf({ kind: 'place', entities: ['FRA'] }, null, true, labels)).toBeNull();
  });
});

describe('revealBounds', () => {
  const box = (id: string) => europe.countries.find((c) => c.id === id)!.bbox;

  it('frames a revealed country without its remote islands (Spain without the Canaries)', () => {
    const b = revealBounds('ESP', europe);
    expect(b).not.toBeNull();
    expect(b![0]).toBeGreaterThan(box('ESP')[0]);
    expect(b![3]).toBeLessThan(box('ESP')[3]);
  });

  it('boundsOf by main bodies leaves remote islands out of a group of candidates', () => {
    const plain = boundsOf(['ESP', 'FRA'], europe)!;
    const main = boundsOf(['ESP', 'FRA'], europe, true)!;
    expect(main[0]).toBeGreaterThan(plain[0]);
    expect(main[3]).toBeLessThan(plain[3]);
  });

  it('is null for a country that is all one body, and for an unknown id', () => {
    expect(revealBounds('DEU', europe)).toBeNull();
    expect(revealBounds('ZZZ', europe)).toBeNull();
  });
});

describe('sheetInset', () => {
  it('is how much of the map the sheet covers, plus the gap', () => {
    // Map 90–478, sheet 161 px tall at the bottom of the stage (478): covers 317–478.
    expect(sheetInset(478, 478, 161, 8)).toBe(169);
  });

  it('counts only the part over the map when the map ends above the stage (options below it)', () => {
    // Map ends at 300, options 300–478, sheet 161 px: it covers 317–478, none of the map.
    expect(sheetInset(300, 478, 161, 8)).toBe(0);
    expect(sheetInset(340, 478, 161, 8)).toBe(31);
  });
});
