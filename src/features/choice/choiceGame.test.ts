import { describe, expect, it } from 'vitest';
import { createCapitalsGame } from '../../core/game/capitals.ts';
import { createFlagsGame, FLAGS_RULES } from '../../core/game/flags.ts';
import { capitalsData, flagsData } from '../../data/choiceData.ts';
import { europe } from '../../data/europe.ts';
import { europeExtended } from '../../data/gameSets.ts';
import {
  choiceAutoAdvanceDelay,
  choiceGameReducer,
  currentQuestion,
  initChoiceGame,
  optionState,
  showsNote,
  type ChoiceAction,
  type ChoiceGameState,
} from './choiceGame.ts';

const reduce = choiceGameReducer(FLAGS_RULES);
const run = (s: ChoiceGameState, ...actions: ChoiceAction[]) => actions.reduce(reduce, s);
const game = () => initChoiceGame(createFlagsGame(europeExtended, europe, flagsData, 7, 'mix'), 3);
const q0 = (s: ChoiceGameState) => currentQuestion(s);
const wrongOf = (s: ChoiceGameState) => q0(s).options.filter((o) => o !== q0(s).correctId);
const choose = (optionId: string): ChoiceAction => ({ type: 'choose', optionId });

describe('answering', () => {
  it('the right option scores 100 and advances once', () => {
    const s = run(game(), choose(q0(game()).correctId));
    expect(s.feedback).toEqual({ kind: 'correct', points: 100 });
    expect(choiceAutoAdvanceDelay(s, FLAGS_RULES)).toBe(1200);
    const next = run(s, { type: 'next', expectedIndex: 0 });
    expect(next.session.index).toBe(1);
    expect(run(next, { type: 'next', expectedIndex: 0 })).toBe(next);
  });

  it('a wrong option is discarded; choosing it again costs nothing', () => {
    const g = game();
    const w = wrongOf(g)[0]!;
    const s = run(g, choose(w));
    expect(s.feedback).toEqual({ kind: 'wrong', attemptsLeft: 1 });
    expect(optionState(s, w)).toBe('wrong');
    expect(run(s, choose(w))).toBe(s);
  });

  it('wrong then right scores 40', () => {
    const g = game();
    const s = run(g, choose(wrongOf(g)[0]!), choose(q0(g).correctId));
    expect(s.feedback).toEqual({ kind: 'correct', points: 40 });
    expect(s.session.score).toBe(40);
  });

  it('two wrong options reveal the answer and wait for next', () => {
    const g = game();
    const [a, b] = wrongOf(g);
    const s = run(g, choose(a!), choose(b!));
    expect(s.feedback).toEqual({ kind: 'revealed', correctId: q0(g).correctId });
    expect(optionState(s, q0(g).correctId)).toBe('revealed');
    expect(optionState(s, a!)).toBe('discarded');
    expect(optionState(s, b!)).toBe('wrong');
    expect(choiceAutoAdvanceDelay(s, FLAGS_RULES)).toBeNull();
    expect(run(s, choose(q0(g).correctId))).toBe(s);
  });

  it('wrong feedback names neither the chosen option nor the answer', () => {
    const g = game();
    const s = run(g, choose(wrongOf(g)[0]!));
    expect(Object.keys(s.feedback!).sort()).toEqual(['attemptsLeft', 'kind']);
  });
});

describe('keys', () => {
  it('1–4 choose the option shown in that position', () => {
    const g = game();
    const s = run(g, { type: 'key', key: '2', dialogOpen: false });
    const second = q0(g).options[1]!;
    expect(optionState(s, second)).not.toBe('idle');
  });

  it('do nothing while a confirmation dialog is open', () => {
    const g = game();
    expect(run(g, { type: 'key', key: '1', dialogOpen: true })).toBe(g);
    const [a, b] = wrongOf(g);
    const revealed = run(g, choose(a!), choose(b!));
    expect(run(revealed, { type: 'key', key: 'Enter', dialogOpen: true })).toBe(revealed);
  });

  it('Enter continues after an answer, and only then', () => {
    const g = game();
    expect(run(g, { type: 'key', key: 'Enter', dialogOpen: false })).toBe(g);
    const [a, b] = wrongOf(g);
    const revealed = run(g, choose(a!), choose(b!));
    expect(run(revealed, { type: 'key', key: 'Enter', dialogOpen: false }).session.index).toBe(1);
  });

  it('ignores other keys and keys beyond the options', () => {
    const g = game();
    expect(run(g, { type: 'key', key: '5', dialogOpen: false })).toBe(g);
    expect(run(g, { type: 'key', key: 'a', dialogOpen: false })).toBe(g);
  });
});

describe('capital notes', () => {
  it('are shown only after answering a capital question', () => {
    let s = initChoiceGame(
      createCapitalsGame(europeExtended, europe, capitalsData, 7, 'from-country'),
      1,
    );
    expect(showsNote(s)).toBe(false);
    s = run(s, choose(q0(s).correctId));
    expect(showsNote(s)).toBe(true);
    const flags = run(game(), choose(q0(game()).correctId));
    expect(showsNote(flags)).toBe(false);
  });
});
