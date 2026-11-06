import { describe, expect, it } from 'vitest';
import { localDay } from '../../core/learning/day.ts';
import { deriveItems } from '../../core/learning/mastery.ts';
import type { AnswerTuple, ProgressDoc, SessionRecord } from '../../core/learning/progress.ts';
import { skillPool } from '../../core/learning/skills.ts';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended } from '../../data/gameSets.ts';
import { atlasSummary, fillOf } from './levels.ts';

const BASE = Date.UTC(2026, 10, 7, 10);
const D0 = localDay(BASE, 0);
const at = (d: number, i: string, a: readonly AnswerTuple[]): SessionRecord => ({
  i,
  t: BASE + d * 86_400_000,
  z: 0,
  m: 'locate',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x: 'free',
  o: 'play',
  a,
});
const doc = (...sessions: SessionRecord[]): ProgressDoc => ({ schema: 1, sessions });
const pool = skillPool('location', europeExtended, europe, {
  flags: flagsData,
  capitals: capitalsData,
});

describe('fillOf', () => {
  it('maps levels to three tints; new has none', () => {
    expect(['new', 'learning', 'known', 'mastered'].map((l) => fillOf(l as never))).toEqual([
      null,
      'tint-1',
      'tint-2',
      'tint-3',
    ]);
  });
});

describe('atlasSummary', () => {
  it('counts only pool entities and sums to the pool size', () => {
    const d = doc(
      at(0, 'aaaaaa', [
        ['ESP', 0, 0],
        ['FRA', 2, 0],
        ['ZZZ', 0, 0],
      ]),
    );
    const s = atlasSummary(deriveItems(d), pool, 'location', D0);
    expect(s.total).toBe(46);
    expect(s.counts).toEqual({ new: 44, learning: 1, known: 1, mastered: 0 });
    expect(s.levels.get('ESP')).toBe('known');
    expect(s.levels.has('ZZZ')).toBe(false);
  });

  it('marks needsReview items as review', () => {
    const d = doc(at(0, 'aaaaaa', [['ESP', 0, 0]]));
    expect(atlasSummary(deriveItems(d), pool, 'location', D0 + 2).review.has('ESP')).toBe(false);
    expect(atlasSummary(deriveItems(d), pool, 'location', D0 + 5).review.has('ESP')).toBe(true);
  });
});
