import { useMemo, useState, type ReactNode } from 'react';
import type { MapDataset } from '../../core/geo/types.ts';
import { SKILLS, type Skill } from '../../core/learning/skills.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import { fillsOf, type AtlasSummary } from '../learning/levels.ts';
import { formatCoordinate, STAMP_PLACES } from '../path/celebration.ts';
import { PassportPage } from '../path/PassportPage.tsx';
import { PassportStamp } from '../path/PassportStamp.tsx';
import type { Stamp } from '../path/pathView.ts';
import '../path/Path.css';

const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();

/** Perfil: the passport of stamps, Europe tinted by mastery of one skill, sound and data. */
export function Profile({
  dataset,
  stamps,
  sections,
  summaries,
  muted,
  notice,
  onMuted,
  onData,
  onExplore,
}: {
  dataset: MapDataset;
  stamps: readonly Stamp[];
  /** The path's sections: one passport page each, in order. */
  sections: readonly { readonly id: string; readonly unitIds: readonly string[] }[];
  summaries: Readonly<Record<Skill, AtlasSummary>>;
  muted: boolean;
  notice?: ReactNode;
  onMuted: (muted: boolean) => void;
  onData: () => void;
  onExplore: () => void;
}) {
  const { t, countryName } = useI18n();
  const p = t.routes.profile;
  const [lens, setLens] = useState<Skill>('location');
  const summary = summaries[lens];
  const fills = useMemo(() => fillsOf(summary.levels), [summary]);
  const activeIds = useMemo(() => new Set(summary.levels.keys()), [summary]);
  const name = (s: Stamp) =>
    s.kind === 'unit' ? (t.learning.groups[s.id] ?? s.id) : (t.routes.path.sections[s.id] ?? s.id);
  const c = summary.counts;

  return (
    <main className="profile">
      <h1 className="profile__title">{p.title}</h1>
      {notice}
      <h2 className="profile__subtitle">{p.passport}</h2>
      <div className="passport">
        {sections.map((section, n) => {
          const own = stamps.filter(
            (s) => (s.kind === 'section' && s.id === section.id) || section.unitIds.includes(s.id),
          );
          return (
            <PassportPage
              key={section.id}
              title={t.routes.path.section(n + 1, t.routes.path.sections[section.id] ?? section.id)}
              page={t.routes.celebration.page(n + 1)}
              className="passport__page"
            >
              <ul className="passport__stamps">
                {own.map((s) => {
                  const place = STAMP_PLACES[s.id];
                  return (
                    <li
                      key={`${s.kind}:${s.id}`}
                      className={`profile__stamp passport__stamp passport__stamp--${s.state}`}
                    >
                      <PassportStamp
                        unitId={s.kind === 'unit' ? s.id : null}
                        state={s.state}
                        top={name(s)}
                        bottom={place ? formatCoordinate(place.lat, place.lon) : undefined}
                        size={72}
                      />
                      <span className="passport__name">{name(s)}</span>
                      <span className="passport__state">{p.stampState[s.state]}</span>
                    </li>
                  );
                })}
              </ul>
            </PassportPage>
          );
        })}
      </div>

      <h2 className="profile__subtitle">{p.lens}</h2>
      <div className="profile__lenses" role="group" aria-label={p.lens}>
        {SKILLS.map((skill) => (
          <button
            key={skill}
            type="button"
            className="button profile__lens"
            aria-pressed={skill === lens}
            onClick={() => setLens(skill)}
          >
            {t.routes.skills[skill]}
          </button>
        ))}
      </div>
      <div className="profile__map">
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
      <p className="ending__muted">{p.legend(c.mastered, c.known, c.learning, c.new)}</p>

      <div className="ending__actions">
        <button
          type="button"
          className="button"
          aria-pressed={!muted}
          onClick={() => onMuted(!muted)}
        >
          {p.sound}: {muted ? p.soundOff : p.soundOn}
        </button>
        <button type="button" className="button" onClick={onData}>
          {p.data}
        </button>
        <button type="button" className="button" onClick={onExplore}>
          {p.explore}
        </button>
      </div>
    </main>
  );
}
