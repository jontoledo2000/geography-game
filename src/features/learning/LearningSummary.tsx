import { useMemo, type ReactNode } from 'react';
import { confusions, type LevelChange } from '../../core/learning/answers.ts';
import type { AnswerTuple } from '../../core/learning/progress.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import type { Level } from '../../core/learning/mastery.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import { fillsOf } from './levels.ts';
import './Learning.css';

const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();
const COUNTRY = /^[A-Z]{3}$/;

export interface LearningSummaryProps {
  readonly dataset: MapDataset;
  readonly answers: readonly AnswerTuple[];
  readonly changes: readonly LevelChange[];
  /** Level after the session of every entity it asked about (the map tints). */
  readonly levels: ReadonlyMap<string, Level>;
  /** First session ever: say what the atlas is. */
  readonly firstSession: boolean;
  /** Progress is being saved: only then the summary speaks of tomorrow. */
  readonly saving: boolean;
  readonly notice?: ReactNode;
  readonly nextLabel: string;
  readonly onNext: () => void;
  readonly onToday: () => void;
}

/** After a guided session or a review: what changed, what comes back tomorrow, what was confused. */
export function LearningSummary({
  dataset,
  answers,
  changes,
  levels,
  firstSession,
  saving,
  notice,
  nextLabel,
  onNext,
  onToday,
}: LearningSummaryProps) {
  const { t, countryName } = useI18n();
  const s = t.learning.summary;
  const name = (id: string) => (COUNTRY.test(id) ? countryName(id) : id);
  const fills = useMemo(() => fillsOf(levels), [levels]);
  const activeIds = useMemo(() => new Set(levels.keys()), [levels]);
  const back = [...new Set(answers.filter(([, o]) => o !== 0).map(([e]) => e))];
  const mixed = confusions(answers).filter((c) => COUNTRY.test(c.wrong));

  return (
    <div className="results">
      <div className="results__map">
        <MapView
          dataset={dataset}
          activeIds={activeIds}
          highlights={NO_HIGHLIGHTS}
          fills={fills}
          showLabel={false}
          markers="always"
          focusRequest={null}
          nameOf={countryName}
          selectable={false}
          onSelect={() => {}}
        />
      </div>
      <section className="results__panel" aria-label={s.title}>
        <h1 className="results__title">{s.title}</h1>
        {notice}
        {firstSession && saving && <p>{s.started}</p>}
        {changes.length === 0 ? (
          <p>{s.noChanges}</p>
        ) : (
          <ul className="learning__changes">
            {changes.map((c) => (
              <li key={c.entity}>{s.change(name(c.entity), t.learning.levels[c.to])}</li>
            ))}
          </ul>
        )}
        {back.length > 0 && saving && <p>{s.tomorrow(back.map(name).join(', '))}</p>}
        {mixed.map((c) => (
          <p key={c.entity} className="learning__hint">
            {s.confused(name(c.entity), name(c.wrong))}
          </p>
        ))}
        <div className="results__actions">
          <button type="button" className="button button--primary" onClick={onNext}>
            {nextLabel}
          </button>
          <button type="button" className="button" onClick={onToday}>
            {s.today}
          </button>
        </div>
      </section>
    </div>
  );
}
