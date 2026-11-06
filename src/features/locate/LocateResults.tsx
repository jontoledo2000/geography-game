import { useMemo, useState, type ReactNode } from 'react';
import type { GameSet } from '../../core/game/gameSet.ts';
import { LOCATE_RULES } from '../../core/game/locate.ts';
import { summarize, type QuestionResult, type SessionState } from '../../core/game/session.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import { ResultsSummary } from '../game/ResultsSummary.tsx';
import { shareUrl } from '../game/share.ts';
import { reviewHighlights } from './results.ts';

const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();

export interface LocateResultsProps {
  readonly dataset: MapDataset;
  readonly set: GameSet;
  readonly session: SessionState;
  readonly onPlayAgain: () => void;
  readonly onReplay: () => void;
  readonly onHome: () => void;
  /** Extra content under the statistics (learning line, save notices). */
  readonly extra?: ReactNode;
}

export function LocateResults({
  dataset,
  set,
  session,
  onPlayAgain,
  onReplay,
  onHome,
  extra,
}: LocateResultsProps) {
  const { t, countryName } = useI18n();
  const summary = useMemo(() => summarize(session, LOCATE_RULES), [session]);
  const [review, setReview] = useState<{ result: QuestionResult; nonce: number } | null>(null);
  const activeIds = useMemo(() => new Set(set.countryIds), [set]);
  const highlights = review ? reviewHighlights(review.result) : NO_HIGHLIGHTS;

  const list = (ids: readonly string[]) => {
    const names = ids.map(countryName);
    return names.length > 1
      ? `${names.slice(0, -1).join(', ')} ${t.results.and} ${names.at(-1)}`
      : (names[0] ?? '');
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
      <ResultsSummary
        summary={summary}
        link={shareUrl(location.origin, 'locate', set.id, session.seed)}
        onPlayAgain={onPlayAgain}
        onReplay={onReplay}
        onHome={onHome}
        extra={extra}
        mistakes={
          summary.mistakes.length === 0 ? null : (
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
                    <span>
                      {t.results.mistake(countryName(m.questionId), list(m.wrongAnswers))}
                    </span>
                    <span className="results__review">{t.results.review}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      />
    </div>
  );
}
