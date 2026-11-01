import { describe, expect, it } from 'vitest';
import { europe } from '../../data/europe.ts';
import { europeExtended, GAME_SETS } from '../../data/gameSets.ts';
import type { GameSet } from './gameSet.ts';
import { classifyLocateAnswer, createLocateGame, LOCATE_RULES } from './locate.ts';
import { createSession, submitAnswer } from './session.ts';

describe('LOCATE_RULES', () => {
  it('holds the approved rules', () => {
    expect(LOCATE_RULES).toEqual({
      version: 1,
      questionsPerGame: 10,
      maxAttempts: 3,
      pointsByAttempt: [100, 60, 30],
      autoAdvanceMs: 1200,
    });
  });
});

describe('createLocateGame', () => {
  it('draws 10 distinct questions from the set, reproducibly, for every GameSet', () => {
    for (const set of GAME_SETS) {
      for (const seed of [1, 2, 999]) {
        const a = createLocateGame(set, europe, seed);
        expect(a.questions).toHaveLength(10);
        expect(new Set(a.questions).size).toBe(10);
        for (const id of a.questions) expect(set.countryIds).toContain(id);
        expect(createLocateGame(set, europe, seed).questions).toEqual(a.questions);
        expect(a.seed).toBe(seed);
      }
    }
  });

  it('gives different games for different seeds', () => {
    const q = (seed: number) => createLocateGame(europeExtended, europe, seed).questions.join();
    const differing = [q(1) !== q(2), q(2) !== q(3), q(1) !== q(3)].filter(Boolean).length;
    expect(differing).toBeGreaterThanOrEqual(2);
  });

  it('rejects a GameSet smaller than the number of questions', () => {
    const tiny: GameSet = {
      ...europeExtended,
      id: 'tiny',
      countryIds: ['FRA', 'ESP', 'ITA', 'DEU', 'PRT'],
    };
    expect(() => createLocateGame(tiny, europe, 1)).toThrow();
  });
});

describe('classifyLocateAnswer', () => {
  const asking = createSession(['FIN', 'FRA'], 1);

  it('evaluates countries of the set', () => {
    expect(classifyLocateAnswer(asking, europeExtended, europe, 'FIN')).toEqual({
      kind: 'evaluate',
      correct: true,
    });
    expect(classifyLocateAnswer(asking, europeExtended, europe, 'SWE')).toEqual({
      kind: 'evaluate',
      correct: false,
    });
  });

  it('flags territories and countries outside the set without evaluating them', () => {
    expect(classifyLocateAnswer(asking, europeExtended, europe, 'ALA')).toEqual({
      kind: 'not-in-game',
      id: 'ALA',
      reason: 'territory',
    });
    expect(classifyLocateAnswer(asking, europeExtended, europe, 'TUR')).toEqual({
      kind: 'not-in-game',
      id: 'TUR',
      reason: 'outside-set',
    });
  });

  it('ignores the sea, unknown ids and answers outside the asking phase', () => {
    expect(classifyLocateAnswer(asking, europeExtended, europe, null)).toEqual({ kind: 'ignore' });
    expect(classifyLocateAnswer(asking, europeExtended, europe, 'ZZZ')).toEqual({ kind: 'ignore' });
    const answered = submitAnswer(asking, 'FIN', true, LOCATE_RULES).state;
    expect(classifyLocateAnswer(answered, europeExtended, europe, 'FRA')).toEqual({
      kind: 'ignore',
    });
  });
});
