import { useMemo, type ReactNode } from 'react';
import type { LevelChange } from '../../core/learning/answers.ts';
import type { Level } from '../../core/learning/mastery.ts';
import type { Skill } from '../../core/learning/skills.ts';
import type { MapDataset } from '../../core/geo/types.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import { fillsOf } from '../learning/levels.ts';
import './Path.css';

const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();

export interface EndAction {
  readonly label: string;
  readonly onClick: () => void;
  readonly primary?: boolean;
}

export interface LessonEndProps {
  readonly dataset: MapDataset;
  readonly title: string;
  /** Stamp text of a passed challenge or exam. */
  readonly stamp?: string;
  /** Level after the session of every country it asked about (the map tints them). */
  readonly levels: ReadonlyMap<string, Level>;
  readonly changes: readonly LevelChange[];
  /** A failed challenge: its score line and what was missed. */
  readonly score?: string;
  readonly failed?: readonly { readonly entity: string; readonly skill: Skill }[];
  readonly confusion?: { readonly entity: string; readonly wrong: string } | null;
  /** Progress is being saved: only then the screen speaks of another day. */
  readonly saving: boolean;
  readonly notice?: ReactNode;
  readonly actions: readonly EndAction[];
}

/** End of a lesson, a practice or a challenge: Europe with what was asked lit, and what changed. */
export function LessonEnd({
  dataset,
  title,
  stamp,
  levels,
  changes,
  score,
  failed,
  confusion,
  saving,
  notice,
  actions,
}: LessonEndProps) {
  const { t, countryName } = useI18n();
  const e = t.routes.end;
  const fills = useMemo(() => fillsOf(levels), [levels]);
  const activeIds = useMemo(() => new Set(levels.keys()), [levels]);

  return (
    <div className="ending">
      <div className="ending__map">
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
      <section className="ending__panel" aria-label={title}>
        <h1 className="ending__title">{title}</h1>
        {stamp && (
          <p className="ending__stamp" role="status">
            {stamp}
          </p>
        )}
        {notice}
        {score && <p className="ending__text">{score}</p>}
        {failed && failed.length > 0 && (
          <>
            <p className="ending__text">{e.failedLead}</p>
            <ul className="ending__list">
              {failed.map((f) => (
                <li key={`${f.entity}:${f.skill}`}>
                  {e.failedItem(countryName(f.entity), t.routes.skills[f.skill])}
                </li>
              ))}
            </ul>
          </>
        )}
        {changes.length > 0 && (
          <ul className="ending__list">
            {changes.map((c) => (
              <li key={`${c.entity}:${c.skill}`}>
                {t.learning.summary.change(
                  `${countryName(c.entity)} (${t.routes.skillOne[c.skill]})`,
                  t.learning.levels[c.to],
                )}
              </li>
            ))}
          </ul>
        )}
        {confusion && (
          <p className="ending__muted">
            {t.learning.summary.confused(
              countryName(confusion.entity),
              countryName(confusion.wrong),
            )}
          </p>
        )}
        {saving && !failed?.length && <p className="ending__muted">{e.tomorrow}</p>}
        <div className="ending__actions">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              className={a.primary ? 'button button--primary' : 'button'}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
