import { useMemo, useState, type ReactNode } from 'react';
import type { GameSet } from '../../core/game/gameSet.ts';
import { PLACE_RULES } from '../../core/game/place.ts';
import { summarize } from '../../core/game/session.ts';
import { pieceOf, piecePolygons } from '../../core/geo/piece.ts';
import type { MarkerPolicy } from '../../core/geo/hitTest.ts';
import { polygonsToSvgPath } from '../../core/geo/svgPath.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import { ResultsSummary } from '../game/ResultsSummary.tsx';
import { shareUrl } from '../game/share.ts';
import { PieceLayer } from './PieceLayer.tsx';
import type { PlaceResult } from './PlaceGame.tsx';
import type { PlaceQuestionLog } from './placeGame.ts';
import { mistakeText, placeMistakes, reviewBounds } from './results.ts';
import './Place.css';

const NO_MARKERS: MarkerPolicy = { maxVisibleSpan: 0 };
const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();

export interface PlaceResultsProps {
  readonly dataset: MapDataset;
  readonly set: GameSet;
  readonly result: PlaceResult;
  readonly onPlayAgain: () => void;
  readonly onReplay: () => void;
  readonly onHome: () => void;
  /** Extra content under the statistics (learning line, save notices). */
  readonly extra?: ReactNode;
}

export function PlaceResults({
  dataset,
  set,
  result,
  onPlayAgain,
  onReplay,
  onHome,
  extra,
}: PlaceResultsProps) {
  const { t, countryName } = useI18n();
  const summary = useMemo(() => summarize(result.session, PLACE_RULES), [result]);
  const mistakes = useMemo(() => placeMistakes(result.log), [result]);
  const [review, setReview] = useState<{ log: PlaceQuestionLog; nonce: number } | null>(null);
  const activeIds = useMemo(() => new Set(set.countryIds), [set]);

  const reviewed = useMemo(() => {
    if (!review) return null;
    const country = dataset.countries.find((c) => c.id === review.log.questionId)!;
    const piece = pieceOf(country, PLACE_RULES.piecePolicy, dataset.projection.kmPerUnit);
    const offsets = review.log.attempts.map((a) => a.offset);
    return {
      d: polygonsToSvgPath(piecePolygons(country, piece)),
      offsets,
      focus: {
        id: country.id,
        nonce: review.nonce,
        bounds: reviewBounds(piece, offsets),
      },
    };
  }, [review, dataset]);

  return (
    <div className="results">
      <div className="results__map">
        <MapView
          dataset={dataset}
          activeIds={activeIds}
          highlights={
            review ? new Map([[review.log.questionId, 'revealed' as const]]) : NO_HIGHLIGHTS
          }
          showLabel={false}
          markers={NO_MARKERS}
          focusRequest={reviewed?.focus ?? null}
          nameOf={countryName}
          onSelect={() => {}}
          selectable={false}
          layer={
            reviewed && (
              <PieceLayer
                d={reviewed.d}
                centre={[0, 0]}
                size={Infinity}
                state="idle"
                traces={reviewed.offsets}
                reducedMotion
              />
            )
          }
        />
      </div>
      <ResultsSummary
        summary={summary}
        link={shareUrl(location.origin, 'place', set.id, result.session.seed)}
        onPlayAgain={onPlayAgain}
        onReplay={onReplay}
        onHome={onHome}
        extra={extra}
        mistakes={
          mistakes.length === 0 ? null : (
            <ul className="results__mistakes">
              {mistakes.map((m) => (
                <li key={m.questionId}>
                  <button
                    type="button"
                    className={
                      review?.log.questionId === m.questionId
                        ? 'results__mistake results__mistake--active'
                        : 'results__mistake'
                    }
                    aria-pressed={review?.log.questionId === m.questionId}
                    onClick={() => setReview((r) => ({ log: m, nonce: (r?.nonce ?? 0) + 1 }))}
                  >
                    <span>{mistakeText(m, t.results, countryName)}</span>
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
