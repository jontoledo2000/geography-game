import { useMemo, useState } from 'react';
import type { CountryShape, CountryStatus, MapDataset } from '../../core/geo/types.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from '../../data/gameSets.ts';
import { MapView } from '../../map/MapView.tsx';
import './MapExplorer.css';

const STATUS_LABEL: Record<CountryStatus, string> = {
  sovereign: 'Estado soberano',
  partially_recognized: 'Reconocimiento internacional limitado',
  territory: 'Territorio dependiente',
};

/** Free exploration of the map: select any shape and read what it is. No scoring. */
export function MapExplorer({ dataset }: { dataset: MapDataset }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gameSetId, setGameSetId] = useState(DEFAULT_GAME_SET.id);

  const byId = useMemo(() => new Map(dataset.countries.map((c) => [c.id, c])), [dataset]);
  const gameSet = GAME_SETS.find((s) => s.id === gameSetId) ?? DEFAULT_GAME_SET;
  const activeIds = useMemo(() => new Set(gameSet.countryIds), [gameSet]);
  const selected = selectedId ? byId.get(selectedId) : undefined;

  return (
    <div className="explorer">
      <div className="explorer__map">
        <MapView
          dataset={dataset}
          activeIds={activeIds}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </div>
      <aside className="explorer__panel" aria-label="País seleccionado">
        <div className="explorer__info" aria-live="polite">
          {selected ? (
            <CountryInfo
              country={selected}
              sovereign={selected.sovereignId ? byId.get(selected.sovereignId) : undefined}
              inGameSet={activeIds.has(selected.id)}
              gameSetName={gameSet.name}
            />
          ) : (
            <p className="explorer__hint">Toca o haz clic en un país para identificarlo.</p>
          )}
        </div>
        <label className="explorer__set">
          <span>Conjunto de países</span>
          <select value={gameSetId} onChange={(e) => setGameSetId(e.target.value)}>
            {GAME_SETS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.countryIds.length})
              </option>
            ))}
          </select>
        </label>
      </aside>
    </div>
  );
}

function CountryInfo({
  country,
  sovereign,
  inGameSet,
  gameSetName,
}: {
  country: CountryShape;
  sovereign: CountryShape | undefined;
  inGameSet: boolean;
  gameSetName: string;
}) {
  return (
    <>
      <h2 className="explorer__name">{country.name}</h2>
      <p className="explorer__status">
        {STATUS_LABEL[country.status]}
        {country.status === 'territory' && country.sovereignId && (
          <> · soberanía: {sovereign?.name ?? country.sovereignId}</>
        )}
      </p>
      <p className="explorer__meta">
        {country.status === 'territory'
          ? 'Los territorios no puntúan como respuesta en los modos de juego.'
          : inGameSet
            ? `Incluido en «${gameSetName}».`
            : `Fuera de «${gameSetName}» (contexto).`}
      </p>
    </>
  );
}
