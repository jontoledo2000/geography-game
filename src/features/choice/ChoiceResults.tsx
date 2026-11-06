import { useMemo, useState, type ReactNode } from 'react';
import type { Direction } from '../../core/game/choice.ts';
import type { GameSet } from '../../core/game/gameSet.ts';
import { summarize } from '../../core/game/session.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import { ResultsSummary } from '../game/ResultsSummary.tsx';
import { shareUrl } from '../game/share.ts';
import { CHOICE_RULES, type ChoiceMode, type ChoiceResult } from './ChoiceGame.tsx';
import { FlagImage } from './FlagImage.tsx';
import { choiceMistakes, mistakeText } from './results.ts';
import './Choice.css';

const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();

export interface ChoiceResultsProps {
  readonly mode: ChoiceMode;
  readonly dataset: MapDataset;
  readonly set: GameSet;
  readonly direction: Direction;
  readonly result: ChoiceResult;
  readonly onPlayAgain: () => void;
  readonly onReplay: () => void;
  readonly onHome: () => void;
  /** Extra content under the statistics (learning line, save notices). */
  readonly extra?: ReactNode;
}

/** Results of Flags and Capitals: each mistake, once tapped, is located on the map. */
export function ChoiceResults({
  mode,
  dataset,
  set,
  direction,
  result,
  onPlayAgain,
  onReplay,
  onHome,
  extra,
}: ChoiceResultsProps) {
  const { t, locale, countryName } = useI18n();
  const summary = useMemo(() => summarize(result.session, CHOICE_RULES[mode]), [result, mode]);
  const mistakes = useMemo(() => choiceMistakes(result), [result]);
  const [review, setReview] = useState<{ id: string; nonce: number } | null>(null);
  const activeIds = useMemo(() => new Set(set.countryIds), [set]);
  const highlights = useMemo<ReadonlyMap<string, HighlightKind>>(
    () => (review ? new Map([[review.id, 'revealed']]) : NO_HIGHLIGHTS),
    [review],
  );

  return (
    <div className="results">
      <div className="results__map">
        <MapView
          dataset={dataset}
          activeIds={activeIds}
          highlights={highlights}
          showLabel={false}
          markers="always"
          focusRequest={review}
          nameOf={countryName}
          onSelect={() => {}}
          selectable={false}
        />
      </div>
      <ResultsSummary
        summary={summary}
        link={shareUrl(location.origin, mode, set.id, result.session.seed, direction)}
        onPlayAgain={onPlayAgain}
        onReplay={onReplay}
        onHome={onHome}
        extra={extra}
        mistakes={
          mistakes.length === 0 ? null : (
            <ul className="results__mistakes">
              {mistakes.map(({ question, chosen }) => {
                const active = review?.id === question.countryId;
                return (
                  <li key={question.countryId}>
                    <button
                      type="button"
                      className={
                        active ? 'results__mistake results__mistake--active' : 'results__mistake'
                      }
                      aria-pressed={active}
                      onClick={() =>
                        setReview((r) => ({ id: question.countryId, nonce: (r?.nonce ?? 0) + 1 }))
                      }
                    >
                      <span>{mistakeText(question, chosen, locale)}</span>
                      {question.kind === 'country-to-flag' && (
                        <span className="choice__mistake-flags" aria-hidden="true">
                          {chosen.map((id) => (
                            <FlagImage key={id} countryId={id} alt="" />
                          ))}
                        </span>
                      )}
                      <span className="results__review">{t.results.review}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        }
      />
    </div>
  );
}
