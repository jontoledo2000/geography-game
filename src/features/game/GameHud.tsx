import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import './Game.css';

export interface GameHudProps {
  /** 1-based question number shown, and the total. */
  readonly progress: number;
  readonly total: number;
  readonly attemptsLeft: number;
  readonly maxAttempts: number;
  /** Omitted in guided sessions and reviews (no score shown). */
  readonly score?: number;
  /** Once an answer has counted, restart and abandon ask for confirmation. */
  readonly progressMade: boolean;
  readonly onRestart: () => void;
  readonly onAbandon: () => void;
  /** The question itself (what each mode asks). */
  readonly children: ReactNode;
  /** A restart/abandon confirmation opened or closed: game shortcuts must yield to it. */
  readonly onDialogChange?: (open: boolean) => void;
  /** Inside a lesson: no restart/abandon menu (the lesson has its own way out). */
  readonly embedded?: boolean;
}

/** Top bar of a game: question, progress, attempts, score and the restart/abandon menu. */
export function GameHud({
  progress,
  total,
  attemptsLeft,
  maxAttempts,
  score,
  progressMade,
  onRestart,
  onAbandon,
  children,
  onDialogChange,
  embedded = false,
}: GameHudProps) {
  const { t } = useI18n();
  const [confirm, setConfirm] = useState<'restart' | 'abandon' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const noRef = useRef<HTMLButtonElement>(null);

  // The confirmation has priority over game shortcuts (Enter) and takes the focus on its safe
  // answer, so Enter there means "No" rather than checking or moving on.
  useEffect(() => {
    onDialogChange?.(confirm !== null);
    if (confirm) noRef.current?.focus();
  }, [confirm, onDialogChange]);

  const request = (action: 'restart' | 'abandon') => {
    setMenuOpen(false);
    if (!progressMade) {
      if (action === 'restart') onRestart();
      else onAbandon();
      return;
    }
    setConfirm(action);
  };

  return (
    <header className="game__hud">
      <div className="game__question" aria-live="polite">
        {children}
      </div>
      <div className="game__stats">
        <span aria-label={t.game.progressLabel(progress, total)}>
          {t.game.progress(progress, total)}
        </span>
        <span className="game__attempts" role="img" aria-label={t.game.attemptsLabel(attemptsLeft)}>
          {Array.from({ length: maxAttempts }, (_, i) => (
            <span key={i} className={i < attemptsLeft ? 'game__dot game__dot--on' : 'game__dot'} />
          ))}
        </span>
        {score !== undefined && <span className="game__score">{t.game.score(score)}</span>}
        {!embedded && (
          <button
            type="button"
            className="game__menu-button"
            aria-label={t.game.menu}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            ⋯
          </button>
        )}
      </div>
      {menuOpen && (
        <div className="game__menu">
          <button type="button" className="button" onClick={() => request('restart')}>
            {t.game.restart}
          </button>
          <button type="button" className="button" onClick={() => request('abandon')}>
            {t.game.abandon}
          </button>
        </div>
      )}
      {confirm && (
        <div className="game__confirm" role="alertdialog" aria-label={t.game.menu}>
          <span>{confirm === 'restart' ? t.game.confirmRestart : t.game.confirmAbandon}</span>
          <button
            type="button"
            className="button button--primary"
            onClick={confirm === 'restart' ? onRestart : onAbandon}
          >
            {t.game.yes}
          </button>
          <button ref={noRef} type="button" className="button" onClick={() => setConfirm(null)}>
            {t.game.no}
          </button>
        </div>
      )}
    </header>
  );
}
