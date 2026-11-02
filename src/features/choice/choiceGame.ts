import {
  isCorrectChoice,
  type ChoiceGame,
  type ChoiceQuestion,
  type ChoiceRules,
} from '../../core/game/choice.ts';
import { nextQuestion, submitAnswer, type SessionState } from '../../core/game/session.ts';

/**
 * State of a Flags or Capitals game screen: the questions, the core session and what the
 * screen shows about the last choice. Pure (no React, no timers), so every transition is tested.
 */
export type ChoiceFeedback =
  | { readonly kind: 'correct'; readonly points: number }
  /** Neutral: names neither the chosen option nor the answer. */
  | { readonly kind: 'wrong'; readonly attemptsLeft: number }
  | { readonly kind: 'revealed'; readonly correctId: string };

export interface ChoiceGameState {
  /** Identifies one game: a restart gets a new key, so nothing from the old game can act on it. */
  readonly gameKey: number;
  readonly questions: readonly ChoiceQuestion[];
  readonly session: SessionState;
  readonly feedback: ChoiceFeedback | null;
}

export type ChoiceAction =
  | { readonly type: 'choose'; readonly optionId: string }
  /** 1–4 choose the option in that position; Enter continues after an answer. */
  | { readonly type: 'key'; readonly key: string; readonly dialogOpen: boolean }
  /** Continue button, Enter, or the auto-advance timer. */
  | { readonly type: 'next'; readonly expectedIndex: number };

export type OptionState = 'idle' | 'discarded' | 'wrong' | 'correct' | 'revealed';

export function initChoiceGame(game: ChoiceGame, gameKey: number): ChoiceGameState {
  return { gameKey, questions: game.questions, session: game.session, feedback: null };
}

export function currentQuestion(state: ChoiceGameState): ChoiceQuestion {
  const { index, questions } = state.session;
  return state.questions[Math.min(index, questions.length - 1)]!;
}

export function choiceGameReducer(rules: ChoiceRules) {
  const reduce = (state: ChoiceGameState, action: ChoiceAction): ChoiceGameState => {
    const { session } = state;
    if (action.type === 'next') {
      const next = nextQuestion(session, action.expectedIndex);
      return next === session ? state : { ...state, session: next, feedback: null };
    }
    if (action.type === 'key') {
      if (action.dialogOpen) return state;
      if (action.key === 'Enter') {
        return session.phase.kind === 'answered'
          ? reduce(state, { type: 'next', expectedIndex: session.index })
          : state;
      }
      const n = Number(action.key);
      const option = Number.isInteger(n) && n >= 1 ? currentQuestion(state).options[n - 1] : null;
      return option ? reduce(state, { type: 'choose', optionId: option }) : state;
    }
    // choose
    if (session.phase.kind !== 'asking') return state;
    const question = currentQuestion(state);
    if (!question.options.includes(action.optionId)) return state;
    if (session.wrongAnswers.includes(action.optionId)) return state;
    const correct = isCorrectChoice(question, action.optionId);
    const { state: next, outcome } = submitAnswer(session, action.optionId, correct, rules);
    switch (outcome) {
      case 'correct':
        return {
          ...state,
          session: next,
          feedback: {
            kind: 'correct',
            points: next.phase.kind === 'answered' ? next.phase.result.points : 0,
          },
        };
      case 'wrong':
        return {
          ...state,
          session: next,
          feedback: { kind: 'wrong', attemptsLeft: rules.maxAttempts - next.wrongAnswers.length },
        };
      case 'revealed':
        return {
          ...state,
          session: next,
          feedback: { kind: 'revealed', correctId: question.correctId },
        };
      default:
        return state;
    }
  };
  return reduce;
}

/** How an option is drawn: discarded earlier, the latest mistake, the answer (found or shown). */
export function optionState(state: ChoiceGameState, optionId: string): OptionState {
  const { session } = state;
  const question = currentQuestion(state);
  const wrong = session.wrongAnswers;
  if (session.phase.kind === 'answered' && optionId === question.correctId) {
    return session.phase.result.outcome === 'correct' ? 'correct' : 'revealed';
  }
  if (optionId === wrong.at(-1)) return 'wrong';
  return wrong.includes(optionId) ? 'discarded' : 'idle';
}

/** A capital's clarifying note may show only once the question is answered. */
export function showsNote(state: ChoiceGameState): boolean {
  const kind = currentQuestion(state).kind;
  return (
    state.session.phase.kind === 'answered' &&
    (kind === 'capital-to-country' || kind === 'country-to-capital')
  );
}

/** Milliseconds before moving on automatically (after a correct answer only), or null. */
export function choiceAutoAdvanceDelay(state: ChoiceGameState, rules: ChoiceRules): number | null {
  const { phase } = state.session;
  return phase.kind === 'answered' && phase.result.outcome === 'correct'
    ? rules.autoAdvanceMs
    : null;
}
