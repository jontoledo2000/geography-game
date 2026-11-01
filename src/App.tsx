import { useEffect, useState } from 'react';
import type { SessionState } from './core/game/session.ts';
import type { MapDataset } from './core/geo/types.ts';
import { Home } from './features/home/Home.tsx';
import { readLaunchParams, type LaunchNotice } from './features/locate/launch.ts';
import { MapExplorer } from './features/map-explorer/MapExplorer.tsx';
import { I18nProvider, useI18n } from './i18n/I18nProvider.tsx';

export type Screen =
  | { readonly name: 'home' }
  | { readonly name: 'explorer' }
  | {
      readonly name: 'locate-setup';
      readonly setId: string;
      readonly seed: number | null;
      readonly notices: readonly LaunchNotice[];
    }
  | {
      readonly name: 'locate-game';
      readonly setId: string;
      readonly seed: number;
      readonly gameKey: number;
    }
  | { readonly name: 'locate-results'; readonly setId: string; readonly session: SessionState };

export function App() {
  return (
    <I18nProvider locale="es">
      <Screens />
    </I18nProvider>
  );
}

/** Screen chosen at start-up: a shared Locate link opens its setup; anything else, home. */
function initialScreen(): Screen {
  const launch = readLaunchParams(location.search);
  return launch.mode === 'locate'
    ? { name: 'locate-setup', setId: launch.setId, seed: launch.seed, notices: launch.notices }
    : { name: 'home' };
}

/** The dataset is a separate JS chunk (≈ 516 KB gzip) so the shell renders before it arrives. */
function Screens() {
  const { t } = useI18n();
  const [dataset, setDataset] = useState<MapDataset | null>(null);
  const [failed, setFailed] = useState(false);
  const [screen, setScreen] = useState<Screen>(initialScreen);

  useEffect(() => {
    let cancelled = false;
    import('./data/europe.ts')
      .then((m) => !cancelled && setDataset(m.europe))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const home = () => setScreen({ name: 'home' });

  if (screen.name === 'home') {
    return (
      <Home
        onExplore={() => setScreen({ name: 'explorer' })}
        onLocate={() =>
          setScreen({
            name: 'locate-setup',
            setId: readLaunchParams('').setId,
            seed: null,
            notices: [],
          })
        }
      />
    );
  }
  if (!dataset) {
    return (
      <main className="app-status" aria-busy={!failed}>
        {failed ? t.app.loadFailed : t.app.loading}
      </main>
    );
  }
  if (screen.name === 'explorer') return <MapExplorer dataset={dataset} onBack={home} />;
  // Locate screens arrive in the next task.
  return (
    <main className="app-status">
      <button type="button" onClick={home}>
        {t.app.back}
      </button>
    </main>
  );
}
