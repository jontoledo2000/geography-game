import { useCallback, useEffect, useRef, useState } from 'react';
import type { Direction } from './core/game/choice.ts';
import { placeableIds } from './core/game/place.ts';
import type { SessionState } from './core/game/session.ts';
import type { MapDataset } from './core/geo/types.ts';
import { randomSeed } from './core/seed.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from './data/gameSets.ts';
import { ChoiceGame, type ChoiceMode, type ChoiceResult } from './features/choice/ChoiceGame.tsx';
import { ChoiceResults } from './features/choice/ChoiceResults.tsx';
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
      /** Flags and Capitals only. */
      readonly direction: Direction;
      readonly notices: readonly LaunchNotice[];
    }
  | {
      readonly name: 'game';
      readonly mode: GameMode;
      readonly setId: string;
      readonly seed: number;
      readonly direction: Direction;
      readonly gameKey: number;
    }
  | { readonly name: 'locate-results'; readonly setId: string; readonly session: SessionState }
  | { readonly name: 'place-results'; readonly setId: string; readonly result: PlaceResult }
  | {
      readonly name: 'choice-results';
      readonly mode: ChoiceMode;
      readonly setId: string;
      readonly direction: Direction;
      readonly result: ChoiceResult;
    };

export function App() {
  return (
    <I18nProvider locale="es">
      <Screens />
    </I18nProvider>
  );
}

const newSeed = () => randomSeed(() => crypto.getRandomValues(new Uint32Array(1))[0]!);
const gameSetById = (id: string) => GAME_SETS.find((s) => s.id === id) ?? DEFAULT_GAME_SET;
const DIRECTIONS: readonly Direction[] = ['mix', 'to-country', 'from-country'];

/** Screen chosen at start-up: a shared game link opens its setup; anything else, home. */
function initialScreen(): Screen {
  const launch = readLaunchParams(location.search);
  return launch.mode
    ? {
        name: 'setup',
        mode: launch.mode,
        setId: launch.setId,
        seed: launch.seed,
        direction: launch.direction,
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
  const startGame = useCallback(
    (mode: GameMode, setId: string, seed: number, direction: Direction = 'mix') => {
      gameCounter.current += 1;
      setScreen({ name: 'game', mode, setId, seed, direction, gameKey: gameCounter.current });
    },
    [],
  );
  const finishLocate = useCallback(
    (setId: string) => (session: SessionState) =>
      setScreen({ name: 'locate-results', setId, session }),
    [],
  );
  const finishPlace = useCallback(
    (setId: string) => (result: PlaceResult) => setScreen({ name: 'place-results', setId, result }),
    [],
  );
  const finishChoice = useCallback(
    (mode: ChoiceMode, setId: string, direction: Direction) => (result: ChoiceResult) =>
      setScreen({ name: 'choice-results', mode, setId, direction, result }),
    [],
  );
  const setup = (mode: GameMode) =>
    setScreen({
      name: 'setup',
      mode,
      setId: readLaunchParams('').setId,
      seed: null,
      direction: 'mix',
      notices: [],
    });

  if (screen.name === 'home') {
    return (
      <Home
        onExplore={() => setScreen({ name: 'explorer' })}
        onLocate={() => setup('locate')}
        onPlace={() => setup('place')}
        onFlags={() => setup('flags')}
        onCapitals={() => setup('capitals')}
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
    const { mode, direction } = screen;
    const isChoice = mode === 'flags' || mode === 'capitals';
    const texts = {
      locate: { title: t.locate.title, rules: [t.locate.rules, t.locate.smallCountries] },
      place: { title: t.place.title, rules: [t.place.rules, t.place.howTo] },
      flags: { title: t.flags.title, rules: [t.flags.rules] },
      capitals: { title: t.capitals.title, rules: [t.capitals.rules] },
    }[mode];
    return (
      <GameSetup
        title={texts.title}
        ruleTexts={texts.rules}
        setId={screen.setId}
        seed={screen.seed}
        notices={screen.notices}
        countOf={
          mode === 'place' ? (id) => placeableIds(gameSetById(id), dataset).length : undefined
        }
        onStart={(setId, seed) => startGame(mode, setId, seed ?? newSeed(), direction)}
        onBack={home}
      >
        {isChoice && (
          <label className="game-setup__field">
            <span>{t.choice.directionLabel}</span>
            <select
              value={direction}
              onChange={(e) =>
                setScreen({
                  ...screen,
                  direction: DIRECTIONS.find((d) => d === e.target.value) ?? 'mix',
                })
              }
            >
              {DIRECTIONS.map((d) => (
                <option key={d} value={d}>
                  {(mode === 'flags' ? t.flags : t.capitals).directions[d]}
                </option>
              ))}
            </select>
          </label>
        )}
      </GameSetup>
    );
  }
  if (screen.name === 'game') {
    const { mode, setId, seed, direction, gameKey } = screen;
    const common = {
      key: gameKey,
      dataset,
      set: gameSetById(setId),
      seed,
      gameKey,
      onRestart: () => startGame(mode, setId, newSeed(), direction),
      onAbandon: home,
    };
    if (mode === 'flags' || mode === 'capitals') {
      return (
        <ChoiceGame
          {...common}
          mode={mode}
          direction={direction}
          onFinish={finishChoice(mode, setId, direction)}
        />
      );
    }
    return mode === 'locate' ? (
      <LocateGame {...common} onFinish={finishLocate(setId)} />
    ) : (
      <PlaceGame {...common} onFinish={finishPlace(setId)} />
    );
  }
  if (screen.name === 'choice-results') {
    const { mode, setId, direction, result } = screen;
    return (
      <ChoiceResults
        mode={mode}
        dataset={dataset}
        set={gameSetById(setId)}
        direction={direction}
        result={result}
        onPlayAgain={() => startGame(mode, setId, newSeed(), direction)}
        onReplay={() => startGame(mode, setId, result.session.seed, direction)}
        onHome={home}
      />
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
