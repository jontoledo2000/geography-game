import { useEffect, useMemo, useReducer, useState } from 'react';
import type { GameSet } from '../../core/game/gameSet.ts';
import { LOCATE_RULES } from '../../core/game/locate.ts';
import type { SessionState } from '../../core/game/session.ts';
import type { MarkerPolicy } from '../../core/geo/hitTest.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView } from '../../map/MapView.tsx';
import {
  autoAdvanceDelay,
  highlightsFor,
  initLocateGame,
  locateGameReducer,
  type Feedback,
} from './locateGame.ts';
import './Locate.css';

/** Small-country markers appear only at regional scale (~1500 km), so they never hint answers. */
export const LOCATE_MARKER_SPAN_KM = 1500;

export interface LocateGameProps {
  readonly dataset: MapDataset;
  readonly set: GameSet;
  readonly seed: number;
  /** New key = new game: the parent remounts this screen, cancelling any pending timer. */
  readonly gameKey: number;
  readonly onFinish: (session: SessionState) => void;
  readonly onRestart: () => void;
  readonly onAbandon: () => void;
}

export function LocateGame({
  dataset,
  set,
  seed,
  gameKey,
  onFinish,
  onRestart,
  onAbandon,
}: LocateGameProps) {
  const { t, countryName } = useI18n();
  const reducer = useMemo(() => locateGameReducer(set, dataset, LOCATE_RULES), [set, dataset]);
  const [state, dispatch] = useReducer(reducer, null, () =>
    initLocateGame(set, dataset, seed, gameKey),
  );
  const [confirm, setConfirm] = useState<'restart' | 'abandon' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const { session, feedback } = state;
  const { index, phase } = session;
  const total = session.questions.length;
  const questionId = session.questions[Math.min(index, total - 1)]!;
  const attemptsLeft = LOCATE_RULES.maxAttempts - session.wrongAnswers.length;
  const hasProgress = session.results.length > 0 || session.wrongAnswers.length > 0;

  const markers = useMemo<MarkerPolicy>(
    () => ({ maxVisibleSpan: LOCATE_MARKER_SPAN_KM / dataset.projection.kmPerUnit }),
    [dataset],
  );
  const activeIds = useMemo(() => new Set(set.countryIds), [set]);
  const highlights = useMemo(() => highlightsFor(state), [state]);

  // Auto-advance after a correct answer. One timer per answered question; cleared when the
  // question, the game (remount) or the screen changes. `next` carries the index, so a late or
  // duplicate dispatch (timer + Continue/Enter) never skips a question.
  const delay = autoAdvanceDelay(state, LOCATE_RULES);
  useEffect(() => {
    if (delay === null) return;
    const timer = setTimeout(() => dispatch({ type: 'next', expectedIndex: index }), delay);
    return () => clearTimeout(timer);
  }, [delay, index]);

  // Enter continues while an answer is shown.
  useEffect(() => {
    if (phase.kind !== 'answered') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') dispatch({ type: 'next', expectedIndex: index });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase.kind, index]);

  useEffect(() => {
    if (phase.kind === 'finished') onFinish(session);
  }, [phase.kind, session, onFinish]);

  const request = (action: 'restart' | 'abandon') => {
    setMenuOpen(false);
    if (!hasProgress) {
      if (action === 'restart') onRestart();
      else onAbandon();
      return;
    }
    setConfirm(action);
  };

  return (
    <div className="locate">
      <header className="locate__hud">
        <div className="locate__question" aria-live="polite">
          <span className="locate__ask">{t.locate.question}</span>
          <strong className="locate__country">{countryName(questionId)}</strong>
        </div>
        <div className="locate__stats">
          <span aria-label={t.locate.progressLabel(Math.min(index + 1, total), total)}>
            {t.locate.progress(Math.min(index + 1, total), total)}
          </span>
          <span
            className="locate__attempts"
            role="img"
            aria-label={t.locate.attemptsLabel(attemptsLeft)}
          >
            {Array.from({ length: LOCATE_RULES.maxAttempts }, (_, i) => (
              <span
                key={i}
                className={i < attemptsLeft ? 'locate__dot locate__dot--on' : 'locate__dot'}
              />
            ))}
          </span>
          <span className="locate__score">{t.locate.score(session.score)}</span>
          <button
            type="button"
            className="locate__menu-button"
            aria-label={t.locate.menu}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            ⋯
          </button>
        </div>
        {menuOpen && (
          <div className="locate__menu">
            <button type="button" className="button" onClick={() => request('restart')}>
              {t.locate.restart}
            </button>
            <button type="button" className="button" onClick={() => request('abandon')}>
              {t.locate.abandon}
            </button>
          </div>
        )}
        {confirm && (
          <div className="locate__confirm" role="alertdialog" aria-label={t.locate.menu}>
            <span>{confirm === 'restart' ? t.locate.confirmRestart : t.locate.confirmAbandon}</span>
            <button
              type="button"
              className="button button--primary"
              onClick={confirm === 'restart' ? onRestart : onAbandon}
            >
              {t.locate.yes}
            </button>
            <button type="button" className="button" onClick={() => setConfirm(null)}>
              {t.locate.no}
            </button>
          </div>
        )}
      </header>

      <div className="locate__map">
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
        <FeedbackStrip
          feedback={feedback}
          showContinue={phase.kind === 'answered' && feedback?.kind === 'revealed'}
          onContinue={() => dispatch({ type: 'next', expectedIndex: index })}
        />
      </div>
    </div>
  );
}

function FeedbackStrip({
  feedback,
  showContinue,
  onContinue,
}: {
  feedback: Feedback | null;
  showContinue: boolean;
  onContinue: () => void;
}) {
  const { t, countryName } = useI18n();
  const text = feedback ? feedbackText(feedback, t.locate.feedback, countryName) : '';
  return (
    <div
      className={
        feedback ? `locate__feedback locate__feedback--${feedback.kind}` : 'locate__feedback'
      }
      aria-live="polite"
    >
      {text && <span className="locate__feedback-text">{text}</span>}
      {showContinue && (
        <button type="button" className="button button--primary" onClick={onContinue}>
          {t.locate.continue}
        </button>
      )}
    </div>
  );
}

function feedbackText(
  f: Feedback,
  m: ReturnType<typeof useI18n>['t']['locate']['feedback'],
  name: (id: string) => string,
): string {
  switch (f.kind) {
    case 'correct':
      return m.correct(f.points);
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
