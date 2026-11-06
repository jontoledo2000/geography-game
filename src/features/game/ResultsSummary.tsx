import { useState, type ReactNode } from 'react';
import type { SessionSummary } from '../../core/game/session.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import './Game.css';

export interface ResultsSummaryProps {
  readonly summary: SessionSummary;
  /** Replay link (same mode, set and seed). */
  readonly link: string;
  readonly onPlayAgain: () => void;
  readonly onReplay: () => void;
  readonly onHome: () => void;
  /** The mode's own list of mistakes; null when there are none. */
  readonly mistakes: ReactNode | null;
  /** Extra content under the statistics (S6: learning line, save notices). */
  readonly extra?: ReactNode;
}

/** Results panel shared by the game modes: score, statistics, mistakes and actions. */
export function ResultsSummary({
  summary,
  link,
  onPlayAgain,
  onReplay,
  onHome,
  mistakes,
  extra,
}: ResultsSummaryProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="results__panel" aria-label={t.results.title}>
      <h1 className="results__title">{t.results.title}</h1>
      <p className="results__score">{t.results.score(summary.score, summary.maxScore)}</p>
      <ul className="results__stats">
        <li>{t.results.accuracy(Math.round(summary.accuracy * 100))}</li>
        <li>{t.results.correct(summary.correct, summary.total)}</li>
        <li>{t.results.firstTry(summary.firstTry, summary.total)}</li>
      </ul>
      {extra}

      <h2 className="results__subtitle">{t.results.mistakesTitle}</h2>
      {mistakes ?? <p>{t.results.noMistakes}</p>}

      <div className="results__actions">
        <button type="button" className="button button--primary" onClick={onPlayAgain}>
          {t.results.playAgain}
        </button>
        <button type="button" className="button" onClick={onReplay}>
          {t.results.replay}
        </button>
        <button type="button" className="button" onClick={copy}>
          {copied ? t.results.copied : t.results.copyLink}
        </button>
        <input
          className="results__link"
          readOnly
          value={link}
          aria-label={t.results.linkLabel}
          onFocus={(e) => e.currentTarget.select()}
        />
        <button type="button" className="button" onClick={onHome}>
          {t.app.back}
        </button>
      </div>
    </section>
  );
}
