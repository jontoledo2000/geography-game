import { useMemo, useState } from 'react';
import type { GameSet } from '../../core/game/gameSet.ts';
import { LOCATE_RULES } from '../../core/game/locate.ts';
import { summarize, type QuestionResult, type SessionState } from '../../core/game/session.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import { reviewHighlights, shareUrl } from './results.ts';
import './Locate.css';

const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();

export interface LocateResultsProps {
  readonly dataset: MapDataset;
  readonly set: GameSet;
  readonly session: SessionState;
  readonly onPlayAgain: () => void;
  readonly onReplay: () => void;
  readonly onHome: () => void;
}

export function LocateResults({
  dataset,
  set,
  session,
  onPlayAgain,
  onReplay,
  onHome,
}: LocateResultsProps) {
  const { t, countryName } = useI18n();
  const summary = useMemo(() => summarize(session, LOCATE_RULES), [session]);
  const [review, setReview] = useState<{ result: QuestionResult; nonce: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const link = shareUrl(location.origin, set.id, session.seed);
  const activeIds = useMemo(() => new Set(set.countryIds), [set]);
  const highlights = review ? reviewHighlights(review.result) : NO_HIGHLIGHTS;

  const list = (ids: readonly string[]) => {
    const names = ids.map(countryName);
    return names.length > 1
      ? `${names.slice(0, -1).join(', ')} ${t.results.and} ${names.at(-1)}`
      : (names[0] ?? '');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="results">
      <div className="results__map">
        <MapView
          dataset={dataset}
          activeIds={activeIds}
          highlights={highlights}
          showLabel={false}
          markers="always"
          focusRequest={review ? { id: review.result.questionId, nonce: review.nonce } : null}
          nameOf={countryName}
          onSelect={() => {}}
        />
      </div>
      <section className="results__panel" aria-label={t.results.title}>
        <h1 className="results__title">{t.results.title}</h1>
        <p className="results__score">{t.results.score(summary.score, summary.maxScore)}</p>
        <ul className="results__stats">
          <li>{t.results.accuracy(Math.round(summary.accuracy * 100))}</li>
          <li>{t.results.correct(summary.correct, summary.total)}</li>
          <li>{t.results.firstTry(summary.firstTry, summary.total)}</li>
        </ul>

        <h2 className="results__subtitle">{t.results.mistakesTitle}</h2>
        {summary.mistakes.length === 0 ? (
          <p>{t.results.noMistakes}</p>
        ) : (
          <ul className="results__mistakes">
            {summary.mistakes.map((m) => (
              <li key={m.questionId}>
                <button
                  type="button"
                  className={
                    review?.result.questionId === m.questionId
                      ? 'results__mistake results__mistake--active'
                      : 'results__mistake'
                  }
                  aria-pressed={review?.result.questionId === m.questionId}
                  onClick={() => setReview((r) => ({ result: m, nonce: (r?.nonce ?? 0) + 1 }))}
                >
                  <span>{t.results.mistake(countryName(m.questionId), list(m.wrongAnswers))}</span>
                  <span className="results__review">{t.results.review}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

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
    </div>
  );
}
