import { useMemo } from 'react';
import type { MapDataset } from '../../core/geo/types.ts';
import type { Skill } from '../../core/learning/skills.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import { fillsOf, type AtlasSummary } from '../learning/levels.ts';
import { skillCounts } from '../path/pathView.ts';
import '../path/Path.css';

const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();

/**
 * One skill of the continent: how much of it the user knows on the map, a practice chosen by the
 * mastery log, and the same mode for points in Arcade.
 */
export function PracticeScreen({
  dataset,
  skill,
  summary,
  onPractice,
  onArcade,
  onBack,
}: {
  dataset: MapDataset;
  skill: Skill;
  summary: AtlasSummary;
  onPractice: () => void;
  onArcade: () => void;
  onBack: () => void;
}) {
  const { t, countryName } = useI18n();
  const p = t.routes.practice;
  const fills = useMemo(() => fillsOf(summary.levels), [summary]);
  const activeIds = useMemo(() => new Set(summary.levels.keys()), [summary]);
  const { seen, mastered, total } = skillCounts(summary);
  return (
    <main className="practice">
      <h1 className="practice__title">{p.title(t.routes.skills[skill])}</h1>
      <p className="ending__text">{p.summary(seen, total, mastered)}</p>
      <div className="practice__map">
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
      <p className="ending__muted">{p.hint}</p>
      <div className="ending__actions">
        <button type="button" className="button button--primary" onClick={onPractice}>
          {p.practise}
        </button>
        <button type="button" className="button" onClick={onArcade}>
          {p.arcade}
        </button>
        <button type="button" className="button" onClick={onBack}>
          {p.back}
        </button>
      </div>
    </main>
  );
}
