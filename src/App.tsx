import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CAPITALS_RULES } from './core/game/capitals.ts';
import type { Direction } from './core/game/choice.ts';
import { FLAGS_RULES } from './core/game/flags.ts';
import { LOCATE_RULES } from './core/game/locate.ts';
import { PLACE_RULES, placeableIds } from './core/game/place.ts';
import type { SessionState } from './core/game/session.ts';
import type { MapDataset } from './core/geo/types.ts';
import {
  answersFromChoice,
  answersFromLocate,
  answersFromPlace,
  levelChanges,
} from './core/learning/answers.ts';
import { localDay } from './core/learning/day.ts';
import { groupGameSet } from './core/learning/groups.ts';
import {
  deriveItems,
  itemKey,
  levelOf,
  MASTERY_RULES,
  type Level,
} from './core/learning/mastery.ts';
import {
  isLessonSession,
  type ProgressDoc,
  type SessionContext,
  type SessionMeta,
  type SessionOrigin,
} from './core/learning/progress.ts';
import { modeOfSkill, SKILLS, skillOfMode, skillPool, type Skill } from './core/learning/skills.ts';
import { groupQuestions, recommend, type Recommendation } from './core/learning/today.ts';
import { formatSeed, randomSeed } from './core/seed.ts';
import { capitalsData, flagsData } from './data/choiceData.ts';
import { EUROPE_GROUPS } from './data/didacticGroups.ts';
import { DEFAULT_GAME_SET, GAME_SETS } from './data/gameSets.ts';
import { ChoiceGame, type ChoiceMode, type ChoiceResult } from './features/choice/ChoiceGame.tsx';
import { ChoiceResults } from './features/choice/ChoiceResults.tsx';
import { GameSetup } from './features/game/GameSetup.tsx';
import { readLaunchParams, type GameMode, type LaunchNotice } from './features/game/launch.ts';
import { Home } from './features/home/Home.tsx';
import { initialScreenKind } from './features/learning/copy.ts';
import { DataScreen } from './features/learning/DataScreen.tsx';
import { GroupIntro } from './features/learning/GroupIntro.tsx';
import { LearningLine } from './features/learning/LearningLine.tsx';
import { LearningSummary } from './features/learning/LearningSummary.tsx';
import { atlasSummary } from './features/learning/levels.ts';
import { sessionMeta } from './features/learning/recording.ts';
import { SaveNotice } from './features/learning/SaveNotice.tsx';
import { Today } from './features/learning/Today.tsx';
import { useProgress } from './features/learning/useProgress.ts';
import { Welcome } from './features/learning/Welcome.tsx';
import { LocateGame } from './features/locate/LocateGame.tsx';
import { LocateResults } from './features/locate/LocateResults.tsx';
import { MapExplorer } from './features/map-explorer/MapExplorer.tsx';
import { PlaceGame, type PlaceResult } from './features/place/PlaceGame.tsx';
import { PlaceResults } from './features/place/PlaceResults.tsx';
import { I18nProvider, useI18n } from './i18n/I18nProvider.tsx';

export type Screen =
  | { readonly name: 'welcome' }
  | { readonly name: 'today' }
  | { readonly name: 'home' }
  | { readonly name: 'explorer' }
  | { readonly name: 'data' }
  | { readonly name: 'intro'; readonly groupId: string; readonly origin: SessionOrigin }
  | {
      readonly name: 'setup';
      readonly mode: GameMode;
      readonly setId: string;
      readonly seed: number | null;
      /** Flags and Capitals only. */
      readonly direction: Direction;
      readonly notices: readonly LaunchNotice[];
      readonly origin: SessionOrigin;
    }
  | {
      readonly name: 'game';
      readonly mode: GameMode;
      readonly setId: string;
      readonly seed: number;
      readonly direction: Direction;
      readonly gameKey: number;
      /** Progress-log metadata of this game, created when it starts. */
      readonly meta: SessionMeta;
      /** Explicit, ordered questions (guided sessions, reviews). */
      readonly questions?: readonly string[];
    }
  | {
      readonly name: 'learning-summary';
      readonly meta: SessionMeta;
      readonly entities: readonly string[];
    }
  | {
      readonly name: 'locate-results';
      readonly setId: string;
      readonly session: SessionState;
      readonly meta: SessionMeta;
    }
  | {
      readonly name: 'place-results';
      readonly setId: string;
      readonly result: PlaceResult;
      readonly meta: SessionMeta;
    }
  | {
      readonly name: 'choice-results';
      readonly mode: ChoiceMode;
      readonly setId: string;
      readonly direction: Direction;
      readonly result: ChoiceResult;
      readonly meta: SessionMeta;
    };

export function App() {
  return (
    <I18nProvider locale="es">
      <Screens />
    </I18nProvider>
  );
}

const randomUint32 = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const newSeed = () => randomSeed(randomUint32);
const RULES_VERSION: Record<GameMode, number> = {
  locate: LOCATE_RULES.version,
  place: PLACE_RULES.version,
  flags: FLAGS_RULES.version,
  capitals: CAPITALS_RULES.version,
};
const SKILL_DATA = { flags: flagsData, capitals: capitalsData };

interface StartOptions {
  readonly origin: SessionOrigin;
  readonly context?: SessionContext;
  readonly questions?: readonly string[];
}

const groupById = (id: string) => EUROPE_GROUPS.groups.find((g) => g.id === id);

/** GameSets by id, didactic groups (`group:<id>`) included. */
function gameSetById(id: string) {
  if (id.startsWith('group:')) {
    const group = groupById(id.slice('group:'.length));
    if (group) return groupGameSet(group, DEFAULT_GAME_SET);
  }
  return GAME_SETS.find((s) => s.id === id) ?? DEFAULT_GAME_SET;
}

const DIRECTIONS: readonly Direction[] = ['mix', 'to-country', 'from-country'];

const today = () => {
  const now = new Date();
  return localDay(now.getTime(), now.getTimezoneOffset());
};

/** The progress without one session: the "before" of that session's learning summary. */
const without = (doc: ProgressDoc, sessionId: string): ProgressDoc => ({
  ...doc,
  sessions: doc.sessions.filter((s) => s.i !== sessionId),
});

/** Screen at start-up: a shared game link opens its setup; no progress → welcome; else Hoy. */
function initialScreen(sessions: number): Screen {
  const launch = readLaunchParams(location.search);
  const kind = initialScreenKind(launch.mode !== null, sessions);
  if (kind === 'link' && launch.mode) {
    return {
      name: 'setup',
      mode: launch.mode,
      setId: launch.setId,
      seed: launch.seed,
      direction: launch.direction,
      notices: launch.notices,
      origin: 'link',
    };
  }
  return { name: kind === 'welcome' ? 'welcome' : 'today' };
}

/** The dataset is a separate JS chunk (≈ 516 KB gzip) so the shell renders before it arrives. */
function Screens() {
  const { t } = useI18n();
  const [dataset, setDataset] = useState<MapDataset | null>(null);
  const [failed, setFailed] = useState(false);
  const learning = useProgress();
  const { record, progress } = learning;
  const [screen, setScreen] = useState<Screen>(() => initialScreen(progress.sessions.length));

  useEffect(() => {
    let cancelled = false;
    import('./data/europe.ts')
      .then((m) => !cancelled && setDataset(m.europe))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // Today's local day: refreshed when the tab becomes visible or focused again and every minute,
  // so a tab left open overnight (or a resumed app) recommends for the right day.
  const [day, setDay] = useState(today);
  useEffect(() => {
    const refresh = () => setDay(today());
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    const timer = setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      clearInterval(timer);
    };
  }, []);

  const items = useMemo(() => deriveItems(progress, MASTERY_RULES, day), [progress, day]);
  /** Items as they were before one session (the "before" of its summary or learning line). */
  const itemsWithout = (sessionId: string) =>
    deriveItems(without(progress, sessionId), MASTERY_RULES, day);
  const pools = useMemo(() => {
    if (!dataset) return null;
    const out = {} as Record<Skill, readonly string[]>;
    for (const skill of SKILLS)
      out[skill] = skillPool(skill, DEFAULT_GAME_SET, dataset, SKILL_DATA);
    return out;
  }, [dataset]);
  const atlas = useMemo(
    () => (pools ? atlasSummary(items, pools.location, 'location', day) : undefined),
    [items, pools, day],
  );
  const recommendation = useMemo<Recommendation | null>(
    () => (pools ? recommend({ doc: progress, items, day, pools, groups: EUROPE_GROUPS }) : null),
    [progress, items, pools, day],
  );

  const gameCounter = useRef(0);
  // Hoy replaces the old home; without any progress yet, the welcome screen.
  const noProgress = progress.sessions.length === 0;
  const goToday = useCallback(
    () => setScreen(noProgress ? { name: 'welcome' } : { name: 'today' }),
    [noProgress],
  );
  const goPlay = useCallback(() => setScreen({ name: 'home' }), []);
  // Called from event handlers only: each call is a new game session with a new random id.
  const startGame = useCallback(
    (mode: GameMode, setId: string, seed: number, direction: Direction, options: StartOptions) => {
      gameCounter.current += 1;
      const meta = sessionMeta(
        {
          t: Date.now(),
          z: new Date().getTimezoneOffset(),
          m: mode,
          g: setId,
          s: formatSeed(seed),
          v: RULES_VERSION[mode],
          x: options.context ?? 'free',
          o: options.origin,
        },
        randomUint32,
      );
      setScreen({
        name: 'game',
        mode,
        setId,
        seed,
        direction,
        gameKey: gameCounter.current,
        meta,
        questions: options.questions,
      });
    },
    [],
  );
  const play = (rec: Recommendation, origin: SessionOrigin) => {
    const set = DEFAULT_GAME_SET.id;
    if (rec.kind === 'group') setScreen({ name: 'intro', groupId: rec.group.id, origin });
    else if (rec.kind === 'review') {
      startGame(modeOfSkill(rec.skill), set, newSeed(), 'mix', {
        origin,
        context: 'review',
        questions: rec.questions,
      });
    } else if (rec.kind === 'try-skill') {
      startGame(modeOfSkill(rec.skill), set, newSeed(), 'mix', { origin });
    } else startGame(rec.mode, set, newSeed(), 'mix', { origin });
  };
  const startGroup = (groupId: string, origin: SessionOrigin) => {
    const group = groupById(groupId);
    if (!group) return goToday();
    const seed = newSeed();
    startGame('locate', `group:${group.id}`, seed, 'mix', {
      origin,
      context: 'guided',
      questions: groupQuestions(group, seed),
    });
  };
  /** Guided sessions and reviews end in the learning summary; free games in their results. */
  const finish = (meta: SessionMeta, entities: readonly string[], free: () => void) =>
    meta.x === 'free' ? free() : setScreen({ name: 'learning-summary', meta, entities });
  const setup = (mode: GameMode) =>
    setScreen({
      name: 'setup',
      mode,
      setId: readLaunchParams('').setId,
      seed: null,
      direction: 'mix',
      notices: [],
      origin: 'play',
    });

  const notice = <SaveNotice flags={learning} />;
  /** Progress is being stored (no failure, no refused answer): only then may a screen speak of tomorrow. */
  const saving =
    !learning.clockWrong && ['ok', 'fresh', 'saved', 'invalid'].includes(learning.status);
  /** Learning line + save notices under the results of a free game. */
  const resultsExtra = (meta: SessionMeta, entities: readonly string[]): ReactNode => (
    <>
      <LearningLine
        changes={levelChanges(itemsWithout(meta.i), items, entities, skillOfMode(meta.m))}
      />
      {notice}
    </>
  );

  if (screen.name === 'home') {
    return (
      <Home
        notice={notice}
        onToday={goToday}
        onExplore={() => setScreen({ name: 'explorer' })}
        onLocate={() => setup('locate')}
        onPlace={() => setup('place')}
        onFlags={() => setup('flags')}
        onCapitals={() => setup('capitals')}
      />
    );
  }
  if (!dataset || !pools || !recommendation) {
    return (
      <main className="app-status" aria-busy={!failed}>
        {failed ? t.app.loadFailed : t.app.loading}
      </main>
    );
  }
  if (screen.name === 'welcome') {
    return (
      <Welcome
        onStart={() =>
          setScreen({ name: 'intro', groupId: EUROPE_GROUPS.groups[0]!.id, origin: 'welcome' })
        }
        onExpert={() =>
          startGame('locate', DEFAULT_GAME_SET.id, newSeed(), 'mix', { origin: 'welcome' })
        }
        onRestore={() => setScreen({ name: 'data' })}
        notice={notice}
      />
    );
  }
  if (screen.name === 'intro') {
    const group = groupById(screen.groupId);
    if (!group) return null;
    return (
      <GroupIntro
        key={group.id}
        dataset={dataset}
        group={group}
        onDone={() => startGroup(group.id, screen.origin)}
        onExit={goToday}
      />
    );
  }
  if (screen.name === 'today') {
    return (
      <Today
        recommendation={recommendation}
        notice={notice}
        onPlay={() => play(recommendation, 'today')}
        onAtlas={() => setScreen({ name: 'explorer' })}
        onFreePlay={goPlay}
        onData={() => setScreen({ name: 'data' })}
      />
    );
  }
  if (screen.name === 'data') {
    return (
      <DataScreen
        progress={progress}
        notice={notice}
        onImport={learning.importDoc}
        day={day}
        onBack={goToday}
      />
    );
  }
  if (screen.name === 'explorer')
    return <MapExplorer dataset={dataset} atlas={atlas} onBack={goToday} />;
  if (screen.name === 'learning-summary') {
    const { meta, entities } = screen;
    const skill = skillOfMode(meta.m);
    const session = progress.sessions.find((s) => s.i === meta.i);
    const levels = new Map<string, Level>(
      entities.map((e) => [e, levelOf(items.get(itemKey(e, skill)), skill)]),
    );
    const next = recommendation;
    return (
      <LearningSummary
        dataset={dataset}
        answers={session && !isLessonSession(session) ? session.a : []}
        changes={levelChanges(itemsWithout(meta.i), items, entities, skill)}
        levels={levels}
        firstSession={progress.sessions.length === 1}
        saving={saving}
        notice={notice}
        nextLabel={
          next.kind === 'group'
            ? t.learning.summary.next(t.learning.groups[next.group.id] ?? next.group.id)
            : t.learning.summary.continue
        }
        onNext={() => play(next, 'today')}
        onToday={goToday}
      />
    );
  }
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
        onStart={(setId, seed) =>
          startGame(mode, setId, seed ?? newSeed(), direction, { origin: screen.origin })
        }
        onBack={screen.origin === 'link' ? goToday : goPlay}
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
    const { mode, setId, seed, direction, gameKey, meta, questions } = screen;
    const common = {
      key: gameKey,
      dataset,
      set: gameSetById(setId),
      seed,
      gameKey,
      questions,
      // Learning sessions show no score; every other game (free, shared links, future daily) does.
      scored: meta.x !== 'guided' && meta.x !== 'review',
      onRestart: () =>
        startGame(mode, setId, questions ? seed : newSeed(), direction, {
          origin: meta.o,
          context: meta.x,
          questions,
        }),
      onAbandon: goToday,
    };
    if (mode === 'flags' || mode === 'capitals') {
      return (
        <ChoiceGame
          {...common}
          mode={mode}
          direction={direction}
          onFinish={(result) =>
            finish(meta, result.session.questions, () =>
              setScreen({ name: 'choice-results', mode, setId, direction, result, meta }),
            )
          }
          onAnswer={(r) => record(meta, answersFromChoice(r.questions, r.session))}
        />
      );
    }
    return mode === 'locate' ? (
      <LocateGame
        {...common}
        onFinish={(session) =>
          finish(meta, session.questions, () =>
            setScreen({ name: 'locate-results', setId, session, meta }),
          )
        }
        onAnswer={(session) => record(meta, answersFromLocate(session))}
      />
    ) : (
      <PlaceGame
        {...common}
        onFinish={(result) =>
          finish(meta, result.session.questions, () =>
            setScreen({ name: 'place-results', setId, result, meta }),
          )
        }
        onAnswer={(r) => record(meta, answersFromPlace(r.session))}
      />
    );
  }
  if (screen.name === 'choice-results') {
    const { mode, setId, direction, result, meta } = screen;
    return (
      <ChoiceResults
        mode={mode}
        dataset={dataset}
        set={gameSetById(setId)}
        direction={direction}
        result={result}
        extra={resultsExtra(meta, result.session.questions)}
        onPlayAgain={() => startGame(mode, setId, newSeed(), direction, { origin: 'play' })}
        onReplay={() => startGame(mode, setId, result.session.seed, direction, { origin: 'play' })}
        onHome={goToday}
      />
    );
  }
  if (screen.name === 'place-results') {
    return (
      <PlaceResults
        dataset={dataset}
        set={gameSetById(screen.setId)}
        result={screen.result}
        extra={resultsExtra(screen.meta, screen.result.session.questions)}
        onPlayAgain={() => startGame('place', screen.setId, newSeed(), 'mix', { origin: 'play' })}
        onReplay={() =>
          startGame('place', screen.setId, screen.result.session.seed, 'mix', { origin: 'play' })
        }
        onHome={goToday}
      />
    );
  }
  return (
    <LocateResults
      dataset={dataset}
      set={gameSetById(screen.setId)}
      session={screen.session}
      extra={resultsExtra(screen.meta, screen.session.questions)}
      onPlayAgain={() => startGame('locate', screen.setId, newSeed(), 'mix', { origin: 'play' })}
      onReplay={() =>
        startGame('locate', screen.setId, screen.session.seed, 'mix', { origin: 'play' })
      }
      onHome={goToday}
    />
  );
}
