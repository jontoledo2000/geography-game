import { useMemo, useState } from 'react';
import type { CountryShape, MapDataset } from '../../core/geo/types.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from '../../data/gameSets.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { MapView, type HighlightKind } from '../../map/MapView.tsx';
import './MapExplorer.css';

const NO_HIGHLIGHTS: ReadonlyMap<string, HighlightKind> = new Map();

/** Free exploration of the map: select any shape and read what it is. No scoring. */
export function MapExplorer({ dataset, onBack }: { dataset: MapDataset; onBack?: () => void }) {
  const { t, countryName, gameSetName } = useI18n();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gameSetId, setGameSetId] = useState(DEFAULT_GAME_SET.id);

  const byId = useMemo(() => new Map(dataset.countries.map((c) => [c.id, c])), [dataset]);
  const gameSet = GAME_SETS.find((s) => s.id === gameSetId) ?? DEFAULT_GAME_SET;
  const activeIds = useMemo(() => new Set(gameSet.countryIds), [gameSet]);
  const highlights = useMemo<ReadonlyMap<string, HighlightKind>>(
    () => (selectedId ? new Map([[selectedId, 'selected']]) : NO_HIGHLIGHTS),
    [selectedId],
  );
  const selected = selectedId ? byId.get(selectedId) : undefined;

  return (
    <div className="explorer">
      <div className="explorer__map">
        <MapView
          dataset={dataset}
          activeIds={activeIds}
          highlights={highlights}
          showLabel
          markers="always"
          focusRequest={null}
          nameOf={countryName}
          onSelect={setSelectedId}
        />
      </div>
      <aside className="explorer__panel" aria-label={t.explorer.panelLabel}>
        <div className="explorer__info" aria-live="polite">
          {selected ? (
            <CountryInfo
              country={selected}
              inGameSet={activeIds.has(selected.id)}
              gameSetName={gameSetName(gameSet.id)}
            />
          ) : (
            <p className="explorer__hint">{t.explorer.hint}</p>
          )}
        </div>
        <div className="explorer__actions">
          <label className="explorer__set">
            <span>{t.explorer.setLabel}</span>
            <select value={gameSetId} onChange={(e) => setGameSetId(e.target.value)}>
              {GAME_SETS.map((s) => (
                <option key={s.id} value={s.id}>
                  {gameSetName(s.id)} ({s.countryIds.length})
                </option>
              ))}
            </select>
          </label>
          {onBack && (
            <button type="button" className="explorer__back" onClick={onBack}>
              {t.app.back}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

function CountryInfo({
  country,
  inGameSet,
  gameSetName,
}: {
  country: CountryShape;
  inGameSet: boolean;
  gameSetName: string;
}) {
  const { t, countryName } = useI18n();
  return (
    <>
      <h2 className="explorer__name">{countryName(country.id)}</h2>
      <p className="explorer__status">
        {t.status[country.status]}
        {country.status === 'territory' && country.sovereignId && (
          <> · {t.explorer.sovereignty(countryName(country.sovereignId))}</>
        )}
      </p>
      <p className="explorer__meta">
        {country.status === 'territory'
          ? t.explorer.territoryNote
          : inGameSet
            ? t.explorer.inSet(gameSetName)
            : t.explorer.outsideSet(gameSetName)}
      </p>
    </>
  );
}
