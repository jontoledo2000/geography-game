import type { GameSet } from '../../core/game/gameSet.ts';
import {
  classifyLocateAnswer,
  createLocateGame,
  type LocateRules,
} from '../../core/game/locate.ts';
import { nextQuestion, submitAnswer, type SessionState } from '../../core/game/session.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import type { HighlightKind } from '../../map/MapView.tsx';

/**
 * State of the Locate game screen: the core session plus what the screen shows about the last
 * tap. Pure (no React, no timers), so every transition is unit-tested.
 */
export type Feedback =
  | { readonly kind: 'wrong'; readonly id: string; readonly attemptsLeft: number }
  | { readonly kind: 'correct'; readonly points: number }
  | { readonly kind: 'revealed'; readonly id: string }
  | { readonly kind: 'not-in-game'; readonly id: string }
  | { readonly kind: 'repeated'; readonly id: string };

export interface LocateGameState {
  /** Identifies one game: a restart gets a new key, so nothing from the old game can act on it. */
  readonly gameKey: number;
  readonly session: SessionState;
  readonly feedback: Feedback | null;
  /** Map framing request (MapView focusRequest). */
  readonly focus: { readonly id: string; readonly nonce: number } | null;
}

export type LocateAction =
  /** The map reported a selection (null = sea). Ambiguous taps never get here. */
  | { readonly type: 'select'; readonly id: string | null }
  /** Continue button, Enter, or the auto-advance timer. */
  | { readonly type: 'next'; readonly expectedIndex: number };

type Dataset = Pick<MapDataset, 'countries'>;

export function initLocateGame(
  set: GameSet,
  dataset: Dataset,
  seed: number,
  gameKey: number,
): LocateGameState {
  return { gameKey, session: createLocateGame(set, dataset, seed), feedback: null, focus: null };
}

export function locateGameReducer(set: GameSet, dataset: Dataset, rules: LocateRules) {
  return (state: LocateGameState, action: LocateAction): LocateGameState => {
    if (action.type === 'next') {
      const session = nextQuestion(state.session, action.expectedIndex);
      return session === state.session ? state : { ...state, session, feedback: null };
    }
    const answer = classifyLocateAnswer(state.session, set, dataset, action.id);
    if (answer.kind === 'ignore') return state;
    if (answer.kind === 'not-in-game') {
      return { ...state, feedback: { kind: 'not-in-game', id: answer.id } };
    }
    const id = action.id!;
    const { state: session, outcome } = submitAnswer(state.session, id, answer.correct, rules);
    switch (outcome) {
      case 'ignored':
        return state;
      case 'repeated':
        return { ...state, feedback: { kind: 'repeated', id } };
      case 'wrong':
        return {
          ...state,
          session,
          feedback: {
            kind: 'wrong',
            id,
            attemptsLeft: rules.maxAttempts - session.wrongAnswers.length,
          },
        };
      case 'correct':
        return {
          ...state,
          session,
          feedback: {
            kind: 'correct',
            points: session.phase.kind === 'answered' ? session.phase.result.points : 0,
          },
        };
      case 'revealed': {
        const answerId = session.questions[session.index]!;
        return {
          ...state,
          session,
          feedback: { kind: 'revealed', id: answerId },
          focus: { id: answerId, nonce: (state.focus?.nonce ?? 0) + 1 },
        };
      }
    }
  };
}

/** Map highlights for the current question: discarded answers, the last mistake, the answer. */
export function highlightsFor(state: LocateGameState): ReadonlyMap<string, HighlightKind> {
  const { session } = state;
  const result = session.phase.kind === 'answered' ? session.phase.result : null;
  const wrong = session.wrongAnswers;
  const map = new Map<string, HighlightKind>();
  wrong.forEach((id, i) => {
    map.set(id, !result && i === wrong.length - 1 ? 'wrong' : 'discarded');
  });
  if (result) map.set(result.questionId, result.outcome === 'correct' ? 'correct' : 'revealed');
  return map;
}

/** True once any answer has counted (attempt or score): restart/abandon then ask to confirm. */
export function hasProgress(session: SessionState): boolean {
  return (
    session.results.length > 0 || session.wrongAnswers.length > 0 || session.phase.kind !== 'asking'
  );
}

/** Milliseconds before moving on automatically (after a correct answer only), or null. */
export function autoAdvanceDelay(state: LocateGameState, rules: LocateRules): number | null {
  const { phase } = state.session;
  return phase.kind === 'answered' && phase.result.outcome === 'correct'
    ? rules.autoAdvanceMs
    : null;
}
