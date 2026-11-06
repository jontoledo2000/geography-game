import { useEffect, useMemo, useReducer, useRef } from 'react';
import { answeredResults } from '../../core/learning/answers.ts';
import type { GameSet } from '../../core/game/gameSet.ts';
import { LOCATE_RULES } from '../../core/game/locate.ts';
import type { SessionState } from '../../core/game/session.ts';
import type { MarkerPolicy } from '../../core/geo/hitTest.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView } from '../../map/MapView.tsx';
import { GameFeedback } from '../game/GameFeedback.tsx';
import { GameHud } from '../game/GameHud.tsx';
import { hasProgress } from '../game/progress.ts';
import {
  autoAdvanceDelay,
  highlightsFor,
  initLocateGame,
  locateGameReducer,
  type Feedback,
} from './locateGame.ts';

/** Small-country markers appear only at regional scale (~1500 km), so they never hint answers. */
export const LOCATE_MARKER_SPAN_KM = 1500;

export interface LocateGameProps {
  readonly dataset: MapDataset;
  readonly set: GameSet;
  readonly seed: number;
  /** New key = new game: the parent remounts this screen, cancelling any pending timer. */
  readonly gameKey: number;
  /** Explicit, ordered questions (guided sessions, reviews); default: drawn from the set by seed. */
  readonly questions?: readonly string[];
  readonly onFinish: (session: SessionState) => void;
  /** Called once per newly answered question (before Continue), with the whole session. */
  readonly onAnswer?: (session: SessionState) => void;
  readonly onRestart: () => void;
  readonly onAbandon: () => void;
  /** false in guided sessions and reviews: the score and points are not shown. */
  readonly scored?: boolean;
}

export function LocateGame({
  dataset,
  set,
  seed,
  gameKey,
  questions,
  onFinish,
  onAnswer,
  onRestart,
  onAbandon,
  scored = true,
}: LocateGameProps) {
  const { t, countryName } = useI18n();
  const reducer = useMemo(() => locateGameReducer(set, dataset, LOCATE_RULES), [set, dataset]);
  const [state, dispatch] = useReducer(reducer, null, () =>
    initLocateGame(set, dataset, seed, gameKey, questions),
  );

  const { session, feedback } = state;
  const { index, phase } = session;
  const total = session.questions.length;
  const questionId = session.questions[Math.min(index, total - 1)]!;

  const markers = useMemo<MarkerPolicy>(
    () => ({ maxVisibleSpan: LOCATE_MARKER_SPAN_KM / dataset.projection.kmPerUnit }),
    [dataset],
  );
  const activeIds = useMemo(() => new Set(set.countryIds), [set]);
  const highlights = useMemo(() => highlightsFor(state), [state]);
  const dialogOpen = useRef(false);
  const setDialogOpen = useMemo(
    () => (open: boolean) => {
      dialogOpen.current = open;
    },
    [],
  );

  // Auto-advance after a correct answer. One timer per answered question; cleared when the
  // question, the game (remount) or the screen changes. `next` carries the index, so a late or
  // duplicate dispatch (timer + Continue/Enter) never skips a question.
  const delay = autoAdvanceDelay(state, LOCATE_RULES);
  useEffect(() => {
    if (delay === null) return;
    const timer = setTimeout(() => dispatch({ type: 'next', expectedIndex: index }), delay);
    return () => clearTimeout(timer);
  }, [delay, index]);

  // Enter continues while an answer is shown, unless a confirmation dialog is open.
  useEffect(() => {
    if (phase.kind !== 'answered') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !dialogOpen.current) {
        dispatch({ type: 'next', expectedIndex: index });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase.kind, index]);

  useEffect(() => {
    if (phase.kind === 'finished') onFinish(session);
  }, [phase.kind, session, onFinish]);

  const reported = useRef(0);
  useEffect(() => {
    const answered = answeredResults(session).length;
    if (answered > reported.current) {
      reported.current = answered;
      onAnswer?.(session);
    }
  }, [session, onAnswer]);

  return (
    <div className="game">
      <GameHud
        progress={Math.min(index + 1, total)}
        total={total}
        attemptsLeft={LOCATE_RULES.maxAttempts - session.wrongAnswers.length}
        maxAttempts={LOCATE_RULES.maxAttempts}
        score={scored ? session.score : undefined}
        progressMade={hasProgress(session)}
        onRestart={onRestart}
        onAbandon={onAbandon}
        onDialogChange={setDialogOpen}
      >
        <span className="game__ask">{t.locate.question}</span>
        <strong className="game__country">{countryName(questionId)}</strong>
      </GameHud>

      <div className="game__map">
        <MapView
          dataset={dataset}
          activeIds={activeIds}
          highlights={highlights}
          showLabel={false}
          markers={markers}
          focusRequest={state.focus}
          nameOf={countryName}
          onSelect={(id) => dispatch({ type: 'select', id })}
        />
        <GameFeedback
          kind={feedback?.kind ?? null}
          text={
            feedback
              ? feedbackText(
                  feedback,
                  t.locate.feedback,
                  countryName,
                  scored ? null : t.game.correctPlain,
                )
              : ''
          }
        >
          {phase.kind === 'answered' && feedback?.kind === 'revealed' && (
            <button
              type="button"
              className="button button--primary"
              onClick={() => dispatch({ type: 'next', expectedIndex: index })}
            >
              {t.game.continue}
            </button>
          )}
        </GameFeedback>
      </div>
    </div>
  );
}

function feedbackText(
  f: Feedback,
  m: ReturnType<typeof useI18n>['t']['locate']['feedback'],
  name: (id: string) => string,
  correctPlain: string | null,
): string {
  switch (f.kind) {
    case 'correct':
      return correctPlain ?? m.correct(f.points);
    case 'wrong':
      return m.wrong(name(f.id), f.attemptsLeft);
    case 'revealed':
      return m.revealed(name(f.id));
    case 'not-in-game':
      return m.notInGame(name(f.id));
    case 'repeated':
      return m.repeated(name(f.id));
  }
}
