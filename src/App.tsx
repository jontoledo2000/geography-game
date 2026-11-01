import { useCallback, useEffect, useRef, useState } from 'react';
import { placeableIds } from './core/game/place.ts';
import type { SessionState } from './core/game/session.ts';
import type { MapDataset } from './core/geo/types.ts';
import { randomSeed } from './core/seed.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from './data/gameSets.ts';
import { GameSetup } from './features/game/GameSetup.tsx';
import { readLaunchParams, type GameMode, type LaunchNotice } from './features/game/launch.ts';
import { Home } from './features/home/Home.tsx';
import { LocateGame } from './features/locate/LocateGame.tsx';
import { LocateResults } from './features/locate/LocateResults.tsx';
import { MapExplorer } from './features/map-explorer/MapExplorer.tsx';
import { PlaceGame, type PlaceResult } from './features/place/PlaceGame.tsx';
import { PlaceResults } from './features/place/PlaceResults.tsx';
import { I18nProvider, useI18n } from './i18n/I18nProvider.tsx';

export type Screen =
  | { readonly name: 'home' }
  | { readonly name: 'explorer' }
  | {
      readonly name: 'setup';
      readonly mode: GameMode;
      readonly setId: string;
      readonly seed: number | null;
      readonly notices: readonly LaunchNotice[];
    }
  | {
      readonly name: 'game';
      readonly mode: GameMode;
      readonly setId: string;
      readonly seed: number;
      readonly gameKey: number;
    }
  | { readonly name: 'locate-results'; readonly setId: string; readonly session: SessionState }
  | { readonly name: 'place-results'; readonly setId: string; readonly result: PlaceResult };

export function App() {
  return (
    <I18nProvider locale="es">
      <Screens />
    </I18nProvider>
  );
}

const newSeed = () => randomSeed(() => crypto.getRandomValues(new Uint32Array(1))[0]!);
const gameSetById = (id: string) => GAME_SETS.find((s) => s.id === id) ?? DEFAULT_GAME_SET;

/** Screen chosen at start-up: a shared game link opens its setup; anything else, home. */
function initialScreen(): Screen {
  const launch = readLaunchParams(location.search);
  return launch.mode
    ? {
        name: 'setup',
        mode: launch.mode,
        setId: launch.setId,
        seed: launch.seed,
        notices: launch.notices,
      }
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
  const startGame = useCallback((mode: GameMode, setId: string, seed: number) => {
    gameCounter.current += 1;
    setScreen({ name: 'game', mode, setId, seed, gameKey: gameCounter.current });
  }, []);
  const finishLocate = useCallback(
    (setId: string) => (session: SessionState) =>
      setScreen({ name: 'locate-results', setId, session }),
    [],
  );
  const finishPlace = useCallback(
    (setId: string) => (result: PlaceResult) => setScreen({ name: 'place-results', setId, result }),
    [],
  );
  const setup = (mode: GameMode) =>
    setScreen({ name: 'setup', mode, setId: readLaunchParams('').setId, seed: null, notices: [] });

  if (screen.name === 'home') {
    return (
      <Home
        onExplore={() => setScreen({ name: 'explorer' })}
        onLocate={() => setup('locate')}
        onPlace={() => setup('place')}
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
  if (screen.name === 'setup') {
    const { mode } = screen;
    return (
      <GameSetup
        title={mode === 'locate' ? t.locate.title : t.place.title}
        ruleTexts={
          mode === 'locate'
            ? [t.locate.rules, t.locate.smallCountries]
            : [t.place.rules, t.place.howTo]
        }
        setId={screen.setId}
        seed={screen.seed}
        notices={screen.notices}
        countOf={
          mode === 'place' ? (id) => placeableIds(gameSetById(id), dataset).length : undefined
        }
        onStart={(setId, seed) => startGame(mode, setId, seed ?? newSeed())}
        onBack={home}
      />
    );
  }
  if (screen.name === 'game') {
    const { mode, setId, seed, gameKey } = screen;
    const common = {
      key: gameKey,
      dataset,
      set: gameSetById(setId),
      seed,
      gameKey,
      onRestart: () => startGame(mode, setId, newSeed()),
      onAbandon: home,
    };
    return mode === 'locate' ? (
      <LocateGame {...common} onFinish={finishLocate(setId)} />
    ) : (
      <PlaceGame {...common} onFinish={finishPlace(setId)} />
    );
  }
  if (screen.name === 'place-results') {
    return (
      <PlaceResults
        dataset={dataset}
        set={gameSetById(screen.setId)}
        result={screen.result}
        onPlayAgain={() => startGame('place', screen.setId, newSeed())}
        onReplay={() => startGame('place', screen.setId, screen.result.session.seed)}
        onHome={home}
      />
    );
  }
  return (
    <LocateResults
      dataset={dataset}
      set={gameSetById(screen.setId)}
      session={screen.session}
      onPlayAgain={() => startGame('locate', screen.setId, newSeed())}
      onReplay={() => startGame('locate', screen.setId, screen.session.seed)}
      onHome={home}
    />
  );
}
