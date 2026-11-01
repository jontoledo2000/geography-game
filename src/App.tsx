import { useCallback, useEffect, useRef, useState } from 'react';
import type { SessionState } from './core/game/session.ts';
import type { MapDataset } from './core/geo/types.ts';
import { randomSeed } from './core/seed.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from './data/gameSets.ts';
import { Home } from './features/home/Home.tsx';
import { GameSetup } from './features/game/GameSetup.tsx';
import { readLaunchParams, type LaunchNotice } from './features/game/launch.ts';
import { LocateGame } from './features/locate/LocateGame.tsx';
import { LocateResults } from './features/locate/LocateResults.tsx';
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

const newSeed = () => randomSeed(() => crypto.getRandomValues(new Uint32Array(1))[0]!);
const gameSetById = (id: string) => GAME_SETS.find((s) => s.id === id) ?? DEFAULT_GAME_SET;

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

  const gameCounter = useRef(0);
  const home = useCallback(() => setScreen({ name: 'home' }), []);
  const startGame = useCallback((setId: string, seed: number) => {
    gameCounter.current += 1;
    setScreen({ name: 'locate-game', setId, seed, gameKey: gameCounter.current });
  }, []);
  const finishGame = useCallback(
    (setId: string) => (session: SessionState) =>
      setScreen({ name: 'locate-results', setId, session }),
    [],
  );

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
  if (screen.name === 'locate-setup') {
    return (
      <GameSetup
        title={t.locate.title}
        ruleTexts={[t.locate.rules, t.locate.smallCountries]}
        setId={screen.setId}
        seed={screen.seed}
        notices={screen.notices}
        onStart={(setId, seed) => startGame(setId, seed ?? newSeed())}
        onBack={home}
      />
    );
  }
  if (screen.name === 'locate-game') {
    const { setId, seed, gameKey } = screen;
    return (
      <LocateGame
        key={gameKey}
        dataset={dataset}
        set={gameSetById(setId)}
        seed={seed}
        gameKey={gameKey}
        onFinish={finishGame(setId)}
        onRestart={() => startGame(setId, newSeed())}
        onAbandon={home}
      />
    );
  }
  return (
    <LocateResults
      dataset={dataset}
      set={gameSetById(screen.setId)}
      session={screen.session}
      onPlayAgain={() => startGame(screen.setId, newSeed())}
      onReplay={() => startGame(screen.setId, screen.session.seed)}
      onHome={home}
    />
  );
}
