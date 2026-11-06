import { describe, expect, it } from 'vitest';
import type { ChoiceQuestion } from '../game/choice.ts';
import {
  createSession,
  nextQuestion,
  submitAnswer,
  type QuestionResult,
  type SessionState,
} from '../game/session.ts';
import {
  answersFromChoice,
  answersFromLocate,
  answersFromPlace,
  confusions,
  levelChanges,
  outcomeOf,
} from './answers.ts';
import { itemKey, type ItemState } from './mastery.ts';

const RULES = { maxAttempts: 3, pointsByAttempt: [100, 60, 30] };
function play(questions: string[], answers: string[][]): SessionState {
  let s = createSession(questions, 1);
  questions.forEach((q, n) => {
    if (n > 0) s = nextQuestion(s, n - 1);
    for (const a of answers[n]!) {
      s = submitAnswer(s, a, a === q, RULES).state;
      if (s.phase.kind !== 'asking') break;
    }
  });
  return s;
}
const result = (over: Partial<QuestionResult>): QuestionResult => ({
  questionId: 'ESP',
  wrongAnswers: [],
  outcome: 'correct',
  points: 100,
  ...over,
});

describe('outcomeOf', () => {
  it('maps first / later / revealed', () => {
    expect(outcomeOf(result({}))).toBe(0);
    expect(outcomeOf(result({ wrongAnswers: ['FRA'] }))).toBe(1);
    expect(outcomeOf(result({ outcome: 'revealed', wrongAnswers: ['FRA', 'ITA', 'PRT'] }))).toBe(2);
  });
});

describe('answers from sessions', () => {
  it('locate answers keep wrong ids', () => {
    const s = play(['ESP', 'FRA'], [['ESP'], ['BEL', 'FRA']]);
    expect(answersFromLocate(s)).toEqual([
      ['ESP', 0, 0],
      ['FRA', 1, ['BEL']],
    ]);
  });

  it('place answers never store drop ids', () => {
    const s = play(['ESP'], [['drop-1', 'drop-2', 'ESP']]);
    expect(answersFromPlace(s)).toEqual([['ESP', 1, 0]]);
  });

  it('choice answers carry direction and option ids', () => {
    const questions: ChoiceQuestion[] = [
      {
        countryId: 'ESP',
        kind: 'flag-to-country',
        options: ['ESP', 'FRA', 'ITA', 'PRT'],
        correctId: 'ESP',
      },
      {
        countryId: 'BEL',
        kind: 'country-to-capital',
        options: ['cap:BEL', 'cap:NLD', 'cap:LUX', 'city:Q12892'],
        correctId: 'cap:BEL',
      },
    ];
    let s = createSession(['ESP', 'BEL'], 1);
    s = submitAnswer(s, 'ESP', true, RULES).state;
    s = nextQuestion(s, 0);
    s = submitAnswer(s, 'cap:NLD', false, RULES).state;
    s = submitAnswer(s, 'cap:BEL', true, RULES).state;
    expect(answersFromChoice(questions, s)).toEqual([
      ['ESP', 0, 0, 0],
      ['BEL', 1, ['cap:NLD'], 1],
    ]);
  });

  it('includes the answered question before Continue (abandoning then keeps it)', () => {
    let s = createSession(['ESP', 'FRA'], 1);
    s = submitAnswer(s, 'ITA', false, RULES).state;
    expect(answersFromLocate(s)).toEqual([]);
    s = submitAnswer(s, 'ESP', true, RULES).state;
    expect(answersFromLocate(s)).toEqual([['ESP', 1, ['ITA']]]);
    expect(answersFromLocate(nextQuestion(s, 0))).toEqual([['ESP', 1, ['ITA']]]);
  });

  it('is a pure function of the session (same session twice → equal lists)', () => {
    const s = play(['ESP'], [['FRA', 'ESP']]);
    expect(answersFromLocate(s)).toEqual(answersFromLocate(s));
  });
});

describe('levelChanges and confusions', () => {
  const item = (box: 1 | 2 | 3 | 4 | 5): ItemState => ({
    box,
    lastPromotionDay: 0,
    dueDay: 1,
    intervalDays: 1,
    lastCountedOutcome: 0,
    toCheck: false,
    strongFirst: true,
    firstInDirection: [false, false],
    answers: 1,
    counted: 1,
  });
  it('lists only changed items', () => {
    const before = new Map([[itemKey('ESP', 'location'), item(1)]]);
    const after = new Map([
      [itemKey('ESP', 'location'), item(2)],
      [itemKey('FRA', 'location'), item(1)],
      [itemKey('ITA', 'location'), item(1)],
    ]);
    const ita = new Map([...before, [itemKey('ITA', 'location'), item(1)]]);
    expect(levelChanges(ita, after, ['ESP', 'FRA', 'ITA', 'DEU'], 'location')).toEqual([
      { entity: 'ESP', skill: 'location', from: 'learning', to: 'known' },
      { entity: 'FRA', skill: 'location', from: 'new', to: 'learning' },
    ]);
  });

  it('confusions keep the first wrong answer of each missed question', () => {
    expect(
      confusions([
        ['ESP', 0, 0],
        ['LUX', 2, ['BEL', 'NLD']],
        ['FRA', 1, 0],
      ]),
    ).toEqual([{ entity: 'LUX', wrong: 'BEL' }]);
  });
});
