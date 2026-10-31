import { useState } from 'react';
import { europe } from './data/europe.ts';
import { DEFAULT_GAME_SET } from './data/gameSets.ts';
import { MapView } from './map/MapView.tsx';

const activeIds = new Set(DEFAULT_GAME_SET.countryIds);

export function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return (
    <main style={{ height: '100%' }}>
      <MapView
        dataset={europe}
        activeIds={activeIds}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
    </main>
  );
}
