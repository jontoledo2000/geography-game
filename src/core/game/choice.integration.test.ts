import { describe, expect, it } from 'vitest';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { europe } from '../../data/europe.ts';
import { GAME_SETS } from '../../data/gameSets.ts';
import { CAPITALS_RULES, createCapitalsGame } from './capitals.ts';
import { isCorrectChoice, type ChoiceGame, type ChoiceRules, type Direction } from './choice.ts';
import { createFlagsGame, FLAGS_RULES } from './flags.ts';
import { nextQuestion, submitAnswer, summarize } from './session.ts';

const DIRECTIONS: readonly Direction[] = ['mix', 'to-country', 'from-country'];

/** Plays a whole game: `wrongFirst` wrong options before the right one (or until revealed). */
function play(game: ChoiceGame, rules: ChoiceRules, wrongFirst: number) {
  let s = game.session;
  game.questions.forEach((q, i) => {
    const wrong = q.options.filter((o) => o !== q.correctId);
    for (let n = 0; n < wrongFirst && s.phase.kind === 'asking'; n++) {
      s = submitAnswer(s, wrong[n]!, isCorrectChoice(q, wrong[n]!), rules).state;
    }
    if (s.phase.kind === 'asking') {
      s = submitAnswer(s, q.correctId, isCorrectChoice(q, q.correctId), rules).state;
    }
    s = nextQuestion(s, i);
  });
  expect(s.phase.kind).toBe('finished');
  return summarize(s, rules);
}

const MODES = [
  ['Flags', createFlagsGame, flagsData, FLAGS_RULES],
  ['Capitals', createCapitalsGame, capitalsData, CAPITALS_RULES],
] as const;

describe.each(MODES)('%s with the generic session', (_, create, data, rules) => {
  const games = GAME_SETS.flatMap((set) =>
    DIRECTIONS.flatMap((direction) =>
      Array.from({ length: 20 }, (_, i) =>
        // @ts-expect-error each mode pairs its own data type; MODES keeps them together
        create(set, europe, data, i + 1, direction),
      ),
    ),
  ) as ChoiceGame[];

  it('perfect games score 1000 in every set, direction and seed', () => {
    for (const g of games) expect(play(g, rules, 0).score).toBe(1000);
  });

  it('one mistake per question scores 400', () => {
    for (const g of games) expect(play(g, rules, 1).score).toBe(400);
  });

  it('two mistakes reveal every answer and score 0', () => {
    for (const g of games) {
      const r = play(g, rules, 2);
      expect(r.score).toBe(0);
      expect(r.revealed).toBe(10);
    }
  });
});
