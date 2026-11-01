import { useEffect, useState } from 'react';
import type { MapDataset } from './core/geo/types.ts';
import { MapExplorer } from './features/map-explorer/MapExplorer.tsx';
import { I18nProvider, useI18n } from './i18n/I18nProvider.tsx';

export function App() {
  return (
    <I18nProvider locale="es">
      <Screens />
    </I18nProvider>
  );
}

/** The dataset is a separate JS chunk (≈ 516 KB gzip) so the shell renders before it arrives. */
function Screens() {
  const { t } = useI18n();
  const [dataset, setDataset] = useState<MapDataset | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import('./data/europe.ts')
      .then((m) => !cancelled && setDataset(m.europe))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (dataset) return <MapExplorer dataset={dataset} />;
  return (
    <main className="app-status" aria-busy={!failed}>
      {failed ? t.app.loadFailed : t.app.loading}
    </main>
  );
}
